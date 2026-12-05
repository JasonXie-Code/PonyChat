(function () {
  'use strict';

  const libraryUrl = new URL('../assets/g4-parts/', document.currentScript.src);
  const nav = document.querySelector('.nav-links');
  if (!nav) return;

  const tabs = [
    ['presets', '预设'], ['body', '体型与种族'], ['mane', '鬃毛'], ['tail', '尾巴'],
    ['face', '面部与表情'], ['mark', '可爱标志'], ['gear', '配饰']
  ];
  const speciesLabels = { earth: '陆马', unicorn: '独角兽', pegasus: '天马', alicorn: '天角兽' };
  const baseSubtitles = {
    'baby-pear': 'S07E13 梨果幼驹',
    'baby-mac': 'S07E13 麦穗幼驹',
    filly: 'S07E13 苹果丽丽',
    'child-colt': 'S07E10 校园小公马',
    'teen-mare': 'S07E13 少女金梨',
    'teen-stallion': 'S07E13 少年辉麦',
    mare: 'S07E13 金梨果酱',
    stallion: 'S07E13 年轻大梨',
    draft: 'S07E13 辉麦绒蹄'
  };
  const headViewLabels = [
    ['side', '90° 正侧脸'],
    ['3q', '45° 半侧脸']
  ];
  const gazePresets = [
    { id: 'center', label: '正视', x: 0, y: 0 },
    { id: 'left', label: '左看', x: -4, y: 0 },
    { id: 'right', label: '右看', x: 4, y: 0 },
    { id: 'up', label: '上看', x: 0, y: -4 },
    { id: 'down', label: '下看', x: 0, y: 4 }
  ];
  const pupilShapeLabels = [
    ['original', '原版'],
    ['round', '圆润'],
    ['slit', '竖瞳'],
    ['heart', '爱心'],
    ['star', '星瞳'],
    ['ring', '空心环'],
    ['none', '无']
  ];
  const highlightStyleLabels = [
    ['original', '原版'],
    ['classic', '经典双圆'],
    ['sparkle', '星芒'],
    ['heart', '爱心'],
    ['triple', '水润三点'],
    ['none', '无高光']
  ];
  const highlightSwatches = [
    { hex: '#ffffff', label: '纯白' },
    { hex: '#ffd8ec', label: '樱花粉' },
    { hex: '#fff2b2', label: '暖阳金' },
    { hex: '#cceeff', label: '晴空蓝' }
  ];
  const earPoseLabels = [
    ['perked', '完全立起'],
    ['normal', '自然'],
    ['relaxed', '放松'],
    ['droop', '耷拉'],
    ['pinned', '贴头']
  ];
  const earStyleLabels = [
    ['default', '原版耳'],
    ['fluffy', '绒毛耳'],
    ['bat', '蝙蝠耳'],
    ['changeling', '幻形灵鳍耳']
  ];
  const etherealLabels = [
    ['', '无特效'],
    ['luna', '🌙 夜空星光 Luna'],
    ['celestia', '✨ 极光流光 Celestia']
  ];
  const expressionPills = [
    ['normal', '微笑'],
    ['calm', '平静'],
    ['happy', '开心'],
    ['laugh', '大笑'],
    ['sleep', '睡觉 Zzz'],
    ['angry', '生气'],
    ['sad', '委屈'],
    ['surprised', '惊讶'],
    ['sneeze', '喷嚏'],
    ['yawn', '哈欠'],
    ['wink', '眨单眼'],
    ['silly_wink', '吐舌'],
    ['chew', '咀嚼']
  ];
  const overlayPills = [
    ['blush', '脸红'],
    ['tears', '含泪'],
    ['cry', '哭泣'],
    ['hearts', '爱心'],
    ['sleepZzz', 'Zzz']
  ];
  const animPills = [
    ['static', '静态'],
    ['idle', '站立 Idle'],
    ['walk', '漫步 Walk'],
    ['trot', '小跑 Trot'],
    ['gallop', '疾驰 Gallop'],
    ['fly', '飞翔 Fly'],
    ['hop', '跳跃 Hop'],
    ['sit', '坐下 Sit'],
    ['lie', '趴下 Lie'],
    ['boop', '击蹄 Boop'],
    ['kiss', '亲亲 Kiss'],
    ['dance', '跳舞 Dance'],
    ['dance_party', '狂欢 Party'],
    ['applause', '鼓掌 Clap']
  ];
  const s7PresetIds = new Set([
    'pear-butter', 'pear-butter-flower', 'pear-butter-winter',
    'bright-mac', 'apple-bloom', 'young-grand-pear'
  ]);
  const backgrounds = {
    cream: '柔和米白',
    transparent: '透明',
    meadow: '草地',
    snow: '雪地',
    night: '夜空',
    green: '绿幕'
  };
  const storageKey = 'ponychat-g4-workshop-v2-slots';
  const savedOcsKey = 'ponychat_g4_saved_ocs_v1';
  const defaultOcName = '原创 G4 小马';

  const entry = document.createElement('button');
  entry.type = 'button';
  entry.className = 'nav-link';
  entry.id = 'open-g4-part-library';
  entry.textContent = 'G4 矢量工坊';
  entry.setAttribute('aria-haspopup', 'dialog');
  nav.append(entry);

  const animButtonsHtml = animPills.map(([id, label]) =>
    `<button class="g4-button g4-drawer-pill" type="button" data-g4-anim="${id}" aria-pressed="${id === 'idle'}">${label}</button>`
  ).join('');
  const exprButtonsHtml = expressionPills.map(([id, label]) =>
    `<button class="g4-button g4-drawer-pill g4-expr-pill" type="button" data-g4-expr="${id}" aria-pressed="${id === 'normal'}">${label}</button>`
  ).join('') + '<button class="g4-button g4-drawer-pill g4-talk-pill" type="button" data-g4-action="talk" aria-pressed="false">说话口型</button>';
  const overlayButtonsHtml = overlayPills.map(([id, label]) =>
    `<button class="g4-button g4-drawer-pill g4-ov-pill" type="button" data-g4-overlay="${id}" aria-pressed="false">${label}</button>`
  ).join('') + '<button class="g4-button g4-drawer-pill g4-ov-clear" type="button" data-g4-action="clear-overlays" title="清除全部叠加特效">清除</button>';
  const earButtonsHtml = earPoseLabels.map(([id, label]) =>
    `<button class="g4-button g4-drawer-pill g4-ear-pill" type="button" data-g4-ear-pose="${id}" aria-pressed="${id === 'normal'}">${label}</button>`
  ).join('') + '<button class="g4-button g4-drawer-pill g4-flick-pill" type="button" data-g4-action="ear-flick" title="触发 5 帧抖耳朵动画">✨ 抖耳朵</button>';

  const dialog = document.createElement('dialog');
  dialog.className = 'g4-parts-dialog';
  dialog.setAttribute('aria-labelledby', 'g4-parts-title');
  dialog.innerHTML = `
    <header class="g4-parts-heading">
      <div class="g4-heading-brand">
        <h2 id="g4-parts-title">G4 矢量工坊</h2>
        <span class="g4-studio-badge" data-g4-badge>S07E13 官方骨骼素体</span>
      </div>
      <button class="g4-button" type="button" data-g4-close autofocus>关闭</button>
    </header>
    <div class="g4-parts-workspace" inert>
      <section class="g4-stage-panel" aria-label="小马预览、互动与导出">
        <div class="g4-studio-card">
          <div class="g4-name-bar">
            <div class="g4-name-row">
              <input id="g4-input-name" class="g4-name-input" type="text" maxlength="32" placeholder="输入小马名字（中文 / 英文）" aria-label="小马中文名">
              <span id="g4-save-status" class="g4-status-pill">预设改编</span>
            </div>
            <div class="g4-name-row">
              <input id="g4-input-subtitle" class="g4-name-input g4-name-input-sub" type="text" maxlength="48" placeholder="英文名 / 副标题（可选，如 Starlight OC）" aria-label="英文名或副标题">
            </div>
          </div>

          <div class="g4-parts-preview" data-background="cream" title="点击小马可以击蹄互动哦！">
            <div id="g4-stage-nameplate" class="g4-stage-nameplate"></div>
            <svg id="g4-stage" role="img" aria-label="小马预览（点击小马可击蹄）" viewBox="0 0 320 320"></svg>
            <span class="g4-stage-hint" aria-hidden="true">点击小马可击蹄 ✨</span>
            <div class="g4-stage-overlay" aria-label="缩放控制">
              <button class="g4-mini-pill" type="button" data-g4-zoom="-0.15" title="缩小">－</button>
              <button class="g4-mini-pill" type="button" data-g4-zoom="reset" title="重置缩放" data-g4-zoom-label>100%</button>
              <button class="g4-mini-pill" type="button" data-g4-zoom="0.15" title="放大">＋</button>
            </div>
          </div>

          <div class="g4-stage-toolbar">
            <div class="g4-stage-tools g4-toolbar-row">
              <div class="g4-view-toggle" role="group" aria-label="头部视角">
                <button class="g4-button g4-view-btn" type="button" data-g4-head-view="side" aria-pressed="true">90° 正侧脸</button>
                <button class="g4-button g4-view-btn" type="button" data-g4-head-view="3q" aria-pressed="false">45° 半侧脸</button>
              </div>
              <button class="g4-button g4-tool-btn g4-magic-btn" type="button" data-g4-action="magic" aria-pressed="false" title="切换独角兽 / 天角兽魔法发光">✨ 施法</button>
              <button class="g4-button g4-tool-btn" type="button" data-g4-action="flip" aria-pressed="false">翻转</button>
              <button class="g4-button g4-tool-btn" type="button" data-g4-action="blink" aria-pressed="true">眨眼</button>
            </div>
            <div class="g4-stage-tools g4-toolbar-row">
              <button class="g4-button g4-tool-btn" type="button" data-g4-action="guide" aria-pressed="false">头像框</button>
              <button class="g4-button g4-tool-btn" type="button" data-g4-action="nameplate" aria-controls="g4-stage-nameplate" aria-expanded="true" aria-pressed="true">隐藏昵称</button>
              <label class="g4-select-wrap">背景 <select data-g4-background></select></label>
              <label class="g4-select-wrap">头像底 <select data-g4-portrait>
                <option value="gradient">暖金渐变</option>
                <option value="solid">柔和米白</option>
                <option value="transparent">透明底</option>
              </select></label>
            </div>
          </div>

          <details id="g4-pose-drawer" class="g4-pose-drawer" open>
            <summary class="g4-pose-drawer-summary">
              <span class="g4-drawer-title"><svg class="g4-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="9" cy="6" r="2.2" fill="currentColor"/><circle cx="16" cy="12" r="2.2" fill="currentColor"/><circle cx="11" cy="18" r="2.2" fill="currentColor"/></svg>姿态 / 表情 / 特效 / 耳朵预览</span>
              <span class="g4-pose-drawer-chevron">展开 / 收起</span>
            </summary>
            <div class="g4-pose-drawer-body">
              <div class="g4-drawer-section">
                <span class="g4-drawer-label">动画姿态</span>
                <div class="g4-drawer-strip g4-pose-grid" role="group" aria-label="动画姿态">${animButtonsHtml}</div>
              </div>
              <div class="g4-drawer-section">
                <span class="g4-drawer-label">快捷表情与说话</span>
                <div class="g4-drawer-strip g4-expr-grid" role="group" aria-label="快捷表情与说话">${exprButtonsHtml}</div>
              </div>
              <div class="g4-drawer-section">
                <span class="g4-drawer-label">叠加特效</span>
                <div class="g4-drawer-strip g4-six-grid" role="group" aria-label="叠加表情特效">${overlayButtonsHtml}</div>
              </div>
              <div class="g4-drawer-section">
                <span class="g4-drawer-label">快捷耳姿与抖耳朵</span>
                <div class="g4-drawer-strip g4-six-grid" role="group" aria-label="快捷耳姿与抖耳朵">${earButtonsHtml}</div>
              </div>
            </div>
          </details>

          <div class="g4-export-panel" aria-label="导出与保存">
            <div class="g4-exports g4-exports-main">
              <button class="g4-button g4-button-primary" type="button" data-g4-export="full">全身 PNG · 1024</button>
              <button class="g4-button" type="button" data-g4-export="portrait">圆形头像 · 512</button>
              <button class="g4-button g4-button-gif" type="button" data-g4-action="export-gif">保存 GIF</button>
            </div>
            <div class="g4-exports g4-exports-sub">
              <button class="g4-button" type="button" data-g4-export="svg">矢量 SVG</button>
              <button class="g4-button" type="button" data-g4-action="export-atlas">骨骼贴图集 (512)</button>
            </div>
            <div class="g4-action-row">
              <button class="g4-button" type="button" data-g4-action="new-oc">✨ 新建空白小马</button>
              <button class="g4-button g4-button-save" type="button" data-g4-action="save-oc">💾 保存角色</button>
            </div>
          </div>
        </div>

        <section class="g4-oc-strip-card" aria-label="我的 G4 原创小马">
          <div class="g4-oc-strip-hdr">
            <span>我的 G4 原创小马 (<span data-g4-oc-count>0</span>)</span>
            <span class="g4-oc-strip-hint">点击头像即可载入编辑</span>
          </div>
          <div id="g4-oc-strip" class="g4-oc-strip-body"></div>
        </section>
      </section>

      <section class="g4-parts-controls" aria-label="矢量编辑">
        <div class="g4-control-bar" aria-label="编辑工具">
          <button class="g4-button" type="button" data-g4-action="random">🎲 随机捏马</button>
          <button class="g4-button" type="button" data-g4-action="undo" disabled>撤销</button>
          <button class="g4-button" type="button" data-g4-action="redo" disabled>重做</button>
          <button class="g4-button" type="button" data-g4-action="share" aria-expanded="false" aria-controls="g4-share">配置码</button>
        </div>
        <div class="g4-share" id="g4-share" hidden>
          <label for="g4-code">G4 配置码 / JSON（兼容 g4-v2 / g4-v3 / JSON）</label>
          <textarea id="g4-code" rows="3" spellcheck="false" autocapitalize="off" maxlength="2500000" placeholder="粘贴 g4-v3 / g4-v2 配置码或角色 JSON…"></textarea>
          <div class="g4-control-bar">
            <button class="g4-button" type="button" data-g4-action="copy">复制配置码 (v3)</button>
            <button class="g4-button" type="button" data-g4-action="import">导入配置码 / JSON</button>
            <button class="g4-button" type="button" data-g4-action="export-json">导出 JSON 文件</button>
            <button class="g4-button" type="button" data-g4-action="import-json">导入 JSON 文件</button>
            <input type="file" accept=".json,application/json" data-g4-json-file hidden>
          </div>
        </div>
        <div class="g4-tabs" role="tablist" aria-label="编辑分类"></div>
        <div class="g4-options" id="g4-options" role="tabpanel" tabindex="0"></div>
      </section>
    </div>
    <footer class="g4-footer">
      <span data-g4-status role="status" aria-live="polite"></span>
      <button class="g4-button" type="button" data-g4-retry hidden>重试</button>
    </footer>`;
  document.body.append(dialog);

  const query = selector => dialog.querySelector(selector);
  const action = name => query(`[data-g4-action="${name}"]`);
  const stage = query('#g4-stage');
  const previewWrap = query('.g4-parts-preview');
  const nameplateEl = query('#g4-stage-nameplate');
  const nameInput = query('#g4-input-name');
  const subtitleInput = query('#g4-input-subtitle');
  const saveStatusPill = query('#g4-save-status');
  const ocStripBody = query('#g4-oc-strip');
  const ocCountEl = query('[data-g4-oc-count]');
  const panel = query('#g4-options');
  const workspace = query('.g4-parts-workspace');
  const bgSelect = query('[data-g4-background]');
  const avatarSelect = query('[data-g4-portrait]');
  const zoomLabel = query('[data-g4-zoom-label]');
  const studioBadge = query('[data-g4-badge]');
  const status = query('[data-g4-status]');
  const retry = query('[data-g4-retry]');
  const partButtons = new Map();
  const presetThumbs = new Map();
  let library, renderer, model, history, state, loading, rendering;
  let active = 'presets';
  let activePresetId = null;
  let derivedFromPreset = false;
  let activeSavedOcId = null;
  let isSavedClean = false;
  let activeAnim = 'idle';
  let talkEnabled = false;
  let showNameplate = true;
  let blinkTimer, blinkEndTimer;

  function button(text, onClick, className = 'g4-button') {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = className;
    node.textContent = text;
    node.addEventListener('click', onClick);
    return node;
  }

  function fillSelect(select, options, value) {
    select.replaceChildren(...options.map(([id, label]) => new Option(label, id)));
    select.value = value;
  }

  function say(message) {
    status.textContent = message;
  }

  function queueRender() {
    if (rendering) return;
    rendering = requestAnimationFrame(() => {
      rendering = undefined;
      renderer.render(state);
    });
  }

  function syncNameplateAndIdentity() {
    const cleanName = (state.name || '').trim();
    if (document.activeElement !== nameInput && nameInput.value !== (state.name || '')) {
      nameInput.value = state.name || '';
    }
    if (document.activeElement !== subtitleInput && subtitleInput.value !== (state.subtitle || '')) {
      subtitleInput.value = state.subtitle || '';
    }
    nameplateEl.textContent = cleanName;
    nameplateEl.hidden = !showNameplate || !cleanName;

    const npBtn = action('nameplate');
    npBtn.textContent = showNameplate ? '隐藏昵称' : '显示昵称';
    npBtn.setAttribute('aria-expanded', String(showNameplate));
    npBtn.setAttribute('aria-pressed', String(showNameplate));

    saveStatusPill.classList.remove('saved', 'preset');
    if (isSavedClean && activeSavedOcId) {
      saveStatusPill.textContent = '已保存';
      saveStatusPill.classList.add('saved');
    } else if (derivedFromPreset) {
      saveStatusPill.textContent = '预设改编';
      saveStatusPill.classList.add('preset');
    } else {
      saveStatusPill.textContent = '原创 OC';
    }
  }

  function syncToolbar() {
    previewWrap.dataset.background = state.background;
    previewWrap.style.setProperty('--g4-zoom', String(state.zoom || 1));
    stage.classList.toggle('g4-breathing', !window.PonyChatG4RigRuntime && state.breathing !== false);
    bgSelect.value = state.background;
    avatarSelect.value = state.portraitBackground;
    zoomLabel.textContent = Math.round((state.zoom || 1) * 100) + '%';

    const hasHorn = (state.species === 'unicorn' || state.species === 'alicorn') &&
      (!model || !model.slotDisabled(state.base, 'horn'));
    const magicBtn = action('magic');
    magicBtn.setAttribute('aria-pressed', String(Boolean(state.magicGlow && hasHorn)));
    magicBtn.title = hasHorn
      ? '切换独角魔法发光预览'
      : (library?.bases?.[state.base]?.speciesLock ? '婴儿素体暂不支持独角施法' : '点击将自动添加独角并开启魔法发光');

    action('flip').setAttribute('aria-pressed', String(state.facing === 'right'));
    for (const viewBtn of dialog.querySelectorAll('[data-g4-head-view]')) {
      viewBtn.setAttribute('aria-pressed', String(state.headView === viewBtn.dataset.g4HeadView));
    }
    for (const animBtn of dialog.querySelectorAll('[data-g4-anim]')) {
      animBtn.setAttribute('aria-pressed', String(activeAnim === animBtn.dataset.g4Anim));
    }
    const curExpr = state.expression || 'normal';
    for (const exprBtn of dialog.querySelectorAll('[data-g4-expr]')) {
      exprBtn.setAttribute('aria-pressed', String(curExpr === exprBtn.dataset.g4Expr));
    }
    const ovSet = new Set(Array.isArray(state.overlays) ? state.overlays : []);
    for (const ovBtn of dialog.querySelectorAll('[data-g4-overlay]')) {
      ovBtn.setAttribute('aria-pressed', String(ovSet.has(ovBtn.dataset.g4Overlay)));
    }
    action('clear-overlays').disabled = ovSet.size === 0;

    const curEarPose = state.ear?.pose || 'normal';
    for (const earBtn of dialog.querySelectorAll('[data-g4-ear-pose]')) {
      earBtn.setAttribute('aria-pressed', String(curEarPose === earBtn.dataset.g4EarPose));
    }

    action('talk').setAttribute('aria-pressed', String(talkEnabled));
    action('blink').setAttribute('aria-pressed', String(state.blink === true));
    action('guide').setAttribute('aria-pressed', String(state.avatarGuide === true));
    action('undo').disabled = !history.canUndo();
    action('redo').disabled = !history.canRedo();
    syncNameplateAndIdentity();
  }

  function syncBlink() {
    clearInterval(blinkTimer);
    clearTimeout(blinkEndTimer);
    renderer.setBlink(false);
    if (state.blink && dialog.open && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      blinkTimer = setInterval(() => {
        renderer.setBlink(true);
        blinkEndTimer = setTimeout(() => renderer.setBlink(false), 145);
      }, 4200);
    }
  }

  function edit(change, redraw = false) {
    const oldBlink = state.blink;
    activePresetId = null;
    isSavedClean = false;
    change(state);
    history.commit(state);
    syncToolbar();
    queueRender();
    if (oldBlink !== state.blink) syncBlink();
    if (redraw) drawPanel(true);
  }

  function apply(next, record = true, options = {}) {
    if (!next) return;
    state = next;
    activePresetId = options.presetId || null;
    if (Object.hasOwn(options, 'derivedFromPreset')) derivedFromPreset = Boolean(options.derivedFromPreset);
    if (Object.hasOwn(options, 'savedOcId')) activeSavedOcId = options.savedOcId || null;
    if (Object.hasOwn(options, 'savedClean')) isSavedClean = Boolean(options.savedClean);
    else isSavedClean = false;
    if (record) history.commit(state);
    syncToolbar();
    syncBlink();
    queueRender();
    drawPanel(true);
    renderSavedOcStrip();
  }

  function section(title, subtitle = '') {
    const group = document.createElement('section');
    group.className = 'g4-option-group';
    const header = document.createElement('div');
    header.className = 'g4-section-head';
    const heading = document.createElement('h3');
    heading.textContent = title;
    header.append(heading);
    if (subtitle) {
      const sub = document.createElement('span');
      sub.className = 'g4-section-sub';
      sub.textContent = subtitle;
      header.append(sub);
    }
    group.append(header);
    panel.append(group);
    return group;
  }

  function row(parent) {
    const fields = document.createElement('div');
    fields.className = 'g4-fields';
    parent.append(fields);
    return fields;
  }

  function field(parent, title, input, key = title) {
    const label = document.createElement('label');
    const span = document.createElement('span');
    span.textContent = title;
    input.dataset.g4Focus = key;
    label.append(span, input);
    parent.append(label);
    return input;
  }

  function picker(parent, title, options, value, update) {
    const input = field(parent, title, document.createElement('select'));
    fillSelect(input, options, value);
    input.addEventListener('change', () => edit(next => update(next, input.value), true));
  }

  function toggle(parent, title, value, update) {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = value;
    field(parent, title, input).parentElement.className = 'g4-check';
    input.addEventListener('change', () => edit(next => update(next, input.checked), true));
    return input;
  }

  function liveInput(parent, title, input, value, update) {
    input.value = value;
    field(parent, title, input);
    input.addEventListener('input', () => {
      update(state, input.value);
      queueRender();
    });
    input.addEventListener('change', () => edit(next => update(next, input.value)));
  }

  function color(parent, title, value, update) {
    const input = document.createElement('input');
    input.type = 'color';
    liveInput(parent, title, input, value, update);
  }

  function swatchBar(parent, swatches, currentHex, onSelect) {
    const bar = document.createElement('div');
    bar.className = 'g4-swatch-bar';
    bar.setAttribute('role', 'group');
    for (const item of swatches) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'g4-swatch-dot';
      dot.style.background = item.hex;
      dot.title = `${item.label} (${item.hex})`;
      dot.setAttribute('aria-label', item.label);
      dot.setAttribute('aria-pressed', String(currentHex?.toLowerCase() === item.hex.toLowerCase()));
      dot.addEventListener('click', () => onSelect(item.hex));
      bar.append(dot);
    }
    parent.append(bar);
  }

  function slider(parent, title, value, min, max, step, update) {
    const input = document.createElement('input');
    input.type = 'range';
    Object.assign(input, { min, max, step });
    liveInput(parent, title, input, value, (next, raw) => update(next, Number(raw)));
  }

  function originTag(part) {
    if (!part.file) return null;
    if (part.file.startsWith('s07e13/') || part.file.startsWith('s07e10-colt/')) return { text: 'S7', cls: 'g4-tag-s7' };
    if (part.file.startsWith('mane-six/')) return { text: 'M6', cls: 'g4-tag-m6' };
    if (part.file.startsWith('curated-phase2/')) return { text: 'G4', cls: 'g4-tag-p2' };
    return null;
  }

  function parts(parent, slot, allowNone = true) {
    const grid = document.createElement('div');
    grid.className = 'g4-tile-grid';
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', library.slots[slot].label);
    const selected = slot === 'cutie-mark' && state.customMark ? 'custom' : state.parts[slot];
    const choices = library.parts.filter(part => part.slot === slot && !part.hidden &&
      (!part.baseTypes || part.baseTypes.includes(state.base)));
    if (allowNone) choices.unshift({ id: null, label: '无' });
    for (const part of choices) {
      const tile = button('', () => {
        edit(next => {
          next.parts[slot] = part.id;
          if (slot === 'cutie-mark') next.customMark = null;
          Object.assign(next.parts, part.companionParts || {});
        }, true);
      }, 'g4-part-tile');
      tile.dataset.g4Focus = `${slot}:${part.id}`;
      tile.setAttribute('aria-pressed', String(selected === part.id));
      tile.title = part.label;
      if (part.id) {
        const tag = originTag(part);
        if (tag) {
          const badge = document.createElement('span');
          badge.className = 'g4-part-tag ' + tag.cls;
          badge.textContent = tag.text;
          tile.append(badge);
        }
        let glyph = partButtons.get(part.id);
        if (!glyph) {
          glyph = renderer.thumbnail(part.id);
          if (glyph) partButtons.set(part.id, glyph);
        }
        if (glyph) tile.append(glyph);
      } else {
        const none = document.createElement('span');
        none.className = 'g4-none';
        none.setAttribute('aria-hidden', 'true');
        none.textContent = '×';
        tile.append(none);
      }
      const label = document.createElement('span');
      label.className = 'g4-tile-label';
      label.textContent = part.label;
      tile.append(label);
      grid.append(tile);
    }
    parent.append(grid);
  }

  function palette(parent, group, quickSwatches = null) {
    const fields = row(parent);
    const value = state.colors[group];
    const canInherit = group === 'wing' || group === 'horn';
    const modes = [['original', '保留原色'], ['custom', '自定义配色']];
    if (canInherit) modes.unshift(['auto', '按部件默认'], ['coat', '跟随体色']);
    picker(fields, '配色模式', modes, value.mode, (next, mode) => { next.colors[group].mode = mode; });
    if (value.mode === 'custom') {
      color(fields, '主色', value.primary, (next, hex) => { next.colors[group].primary = hex; });
      if (group === 'mane' || group === 'tail') {
        color(fields, '副色', value.secondary, (next, hex) => { next.colors[group].secondary = hex; });
      }
      color(fields, '点缀色', value.accent, (next, hex) => { next.colors[group].accent = hex; });
      toggle(fields, '自动描边', !value.outline, (next, automatic) => {
        next.colors[group].outline = automatic ? null : '#443353';
      });
      if (value.outline) color(fields, '描边色', value.outline, (next, hex) => { next.colors[group].outline = hex; });
    }
    if (quickSwatches) {
      swatchBar(parent, quickSwatches, value.mode === 'custom' ? value.primary : null, hex => {
        edit(next => {
          next.colors[group].mode = 'custom';
          next.colors[group].primary = hex;
        }, true);
      });
    }
  }

  function position(parent, slot, includeSize) {
    const fields = row(parent);
    const offset = state.offsets[slot];
    const editOffset = name => (next, value) => { next.offsets[slot][name] = value; };
    slider(fields, '水平', offset.x, -35, 35, 1, editOffset('x'));
    slider(fields, '垂直', offset.y, -35, 35, 1, editOffset('y'));
    if (includeSize) slider(fields, '大小', offset.scale, 0.4, 2, 0.05, editOffset('scale'));
    if (offset.x !== 0 || offset.y !== 0 || (includeSize && offset.scale !== 1)) {
      fields.append(button('归位', () => edit(next => {
        next.offsets[slot] = { x: 0, y: 0, scale: 1 };
      }, true)));
    }
  }

  function localSlots() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (Array.isArray(saved)) return [0, 1, 2].map(index => typeof saved[index] === 'string' ? saved[index] : null);
    } catch {}
    return [null, null, null];
  }

  function readSavedOcs() {
    try {
      const raw = JSON.parse(localStorage.getItem(savedOcsKey));
      if (!Array.isArray(raw)) return [];
      return raw.filter(item => item && typeof item.id === 'string' && typeof item.code === 'string');
    } catch {
      return [];
    }
  }

  function writeSavedOcs(list) {
    localStorage.setItem(savedOcsKey, JSON.stringify(list.slice(0, 24)));
  }

  function renderSavedOcStrip() {
    const list = readSavedOcs();
    ocCountEl.textContent = String(list.length);
    if (!list.length) {
      const empty = document.createElement('div');
      empty.className = 'g4-oc-empty';
      empty.textContent = '还没有保存过 G4 原创小马，点击上方「保存角色」即可收录到此 ✨';
      ocStripBody.replaceChildren(empty);
      return;
    }
    const chips = list.map(oc => {
      const chip = document.createElement('div');
      chip.className = 'g4-oc-chip' + (oc.id === activeSavedOcId ? ' active' : '');
      chip.setAttribute('role', 'button');
      chip.tabIndex = 0;
      chip.title = oc.subtitle ? `${oc.name} · ${oc.subtitle}` : oc.name;

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'g4-oc-thumb';
      if (typeof oc.thumb === 'string' && oc.thumb.startsWith('data:image/')) {
        const img = document.createElement('img');
        img.src = oc.thumb;
        img.alt = oc.name || defaultOcName;
        img.loading = 'lazy';
        thumbWrap.append(img);
      } else if (renderer && model) {
        try {
          const decoded = model.normalize(PonyChatG4CreatorState.decode(oc.code));
          thumbWrap.append(renderer.snapshot(decoded));
        } catch {}
      }

      const title = document.createElement('span');
      title.className = 'g4-oc-chip-name';
      title.textContent = oc.name || defaultOcName;

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'g4-oc-chip-del';
      del.title = `删除 ${oc.name || defaultOcName}`;
      del.setAttribute('aria-label', `删除 ${oc.name || defaultOcName}`);
      del.textContent = '×';
      del.addEventListener('click', event => {
        event.stopPropagation();
        const nextList = readSavedOcs().filter(item => item.id !== oc.id);
        try {
          writeSavedOcs(nextList);
          if (activeSavedOcId === oc.id) {
            activeSavedOcId = null;
            isSavedClean = false;
            syncNameplateAndIdentity();
          }
          renderSavedOcStrip();
          say(`已删除「${oc.name || defaultOcName}」`);
        } catch {
          say('无法更新本地存档。');
        }
      });

      const loadOc = () => {
        try {
          const decoded = model.normalize(PonyChatG4CreatorState.decode(oc.code));
          if (!decoded.name && oc.name) decoded.name = oc.name;
          if (!decoded.subtitle && oc.subtitle) decoded.subtitle = oc.subtitle;
          apply(decoded, true, { presetId: null, derivedFromPreset: false, savedOcId: oc.id, savedClean: true });
          say(`已载入原创小马「${decoded.name || defaultOcName}」`);
        } catch {
          say('此角色存档已损坏，无法载入。');
        }
      };

      chip.addEventListener('click', loadOc);
      chip.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          loadOc();
        }
      });

      chip.append(del, thumbWrap, title);
      if (oc.subtitle) {
        const sub = document.createElement('span');
        sub.className = 'g4-oc-chip-sub';
        sub.textContent = oc.subtitle;
        chip.append(sub);
      }
      return chip;
    });
    ocStripBody.replaceChildren(...chips);
  }

  function renderPresetGrid(parent, items) {
    const grid = document.createElement('div');
    grid.className = 'g4-preset-grid';
    for (const preset of items) {
      const card = button('', () => {
        apply(model.normalize({
          ...preset,
          name: preset.name || preset.label || defaultOcName,
          subtitle: preset.subtitle || '',
          headView: state.headView,
          background: state.background,
          portraitBackground: state.portraitBackground,
          blink: state.blink,
          breathing: state.breathing,
          avatarGuide: state.avatarGuide,
          zoom: state.zoom
        }), true, { presetId: preset.id, derivedFromPreset: true, savedOcId: null, savedClean: false });
        say(`已载入 ${preset.label}`);
      }, 'g4-preset-card');
      card.dataset.g4Focus = preset.id;
      card.dataset.g4Preset = preset.id;
      card.setAttribute('aria-pressed', String(activePresetId === preset.id));
      card.title = preset.label;

      let preview = presetThumbs.get(preset.id);
      if (!preview) {
        preview = renderer.snapshot(model.normalize(preset));
        presetThumbs.set(preset.id, preview);
      }
      const frame = document.createElement('div');
      frame.className = 'g4-preset-thumb';
      frame.append(preview);

      const meta = document.createElement('div');
      meta.className = 'g4-preset-meta';
      const title = document.createElement('span');
      title.className = 'g4-preset-name';
      title.textContent = preset.label;
      const sub = document.createElement('span');
      sub.className = 'g4-preset-sub';
      sub.textContent = `${library.bases[preset.base]?.label || preset.base} · ${speciesLabels[preset.species] || ''}`;
      meta.append(title, sub);

      card.append(frame, meta);
      grid.append(card);
    }
    parent.append(grid);
  }

  function drawPresets() {
    const stageOf = preset => library.bases[preset.base]?.stage || 'adult';
    const groups = [
      ['婴儿 · 梨果 / 麦穗幼驹', '《完美梨缘》婴儿期官方素体', p => stageOf(p) === 'baby'],
      ['幼儿 · 小母马 / 小公马', '幼马体型，部件与成年不通用', p => stageOf(p) === 'child'],
      ['青少年 · 少女 / 少年', '少女金梨、戚风、少年辉麦、少年橡木', p => stageOf(p) === 'teen'],
      ['成年 · S07E13 经典角色', '《完美梨缘》官方动画素体直出', p => stageOf(p) === 'adult' && s7PresetIds.has(p.id)],
      ['成年 · 主角 Mane 6 与典藏', '母马 / 公马部件各自独立', p => stageOf(p) === 'adult' && !s7PresetIds.has(p.id)]
    ];
    for (const [title, subtitle, test] of groups) {
      const list = library.presets.filter(test);
      if (list.length) renderPresetGrid(section(title, subtitle), list);
    }
    const slots = section('快速存档槽（兼容旧版 3 槽）', '左侧「我的 G4 原创小马」支持带缩略图的多角色保存');
    localSlots().forEach((saved, index) => {
      const fields = row(slots);
      const loadBtn = button(saved ? `载入存档 ${index + 1}` : `存档 ${index + 1} · 空`, () => {
        try {
          const decoded = model.normalize(PonyChatG4CreatorState.decode(saved));
          if (!decoded.name) decoded.name = `存档 ${index + 1}`;
          apply(decoded, true, { presetId: null, derivedFromPreset: false, savedOcId: null, savedClean: false });
          say(`已载入存档 ${index + 1}`);
        } catch {
          say('此存档无法载入。');
        }
      });
      loadBtn.disabled = !saved;
      const saveBtn = button(saved ? '覆盖' : '保存', () => {
        try {
          const values = localSlots();
          values[index] = PonyChatG4CreatorState.encode(state);
          localStorage.setItem(storageKey, JSON.stringify(values));
          say(`已保存到存档 ${index + 1}`);
          drawPanel(true);
        } catch {
          say('本地存档空间不足或不可用。');
        }
      });
      loadBtn.dataset.g4Focus = `load-slot-${index}`;
      saveBtn.dataset.g4Focus = `save-slot-${index}`;
      fields.append(loadBtn, saveBtn);
    });
  }

  function drawBody() {
    const current = library.bases[state.base];
    const stageKeys = PonyChatG4CreatorState.stageOrder.filter(st =>
      Object.values(library.bases).some(base => base.stage === st));
    const stageSec = section('成长阶段', '婴儿 · 幼儿 · 青少年 · 成年，各阶段部件独立不通用');
    const stageRow = document.createElement('div');
    stageRow.className = 'g4-species-row g4-stage-row';
    for (const st of stageKeys) {
      const pill = button(PonyChatG4CreatorState.stageLabels[st], () => {
        if (current.stage === st) return;
        const candidates = Object.entries(library.bases).filter(([, base]) => base.stage === st);
        const [target] = candidates.find(([, base]) => base.gender === current.gender) || candidates[0];
        edit(next => model.changeBase(next, target), true);
      }, 'g4-button g4-species-pill');
      pill.dataset.g4Focus = 'stage:' + st;
      pill.setAttribute('aria-pressed', String(current.stage === st));
      stageRow.append(pill);
    }
    stageSec.append(stageRow);

    const baseSec = section('体型素体', `${PonyChatG4CreatorState.stageLabels[current.stage]}阶段可选`);
    const baseGrid = document.createElement('div');
    baseGrid.className = 'g4-pill-grid';
    for (const [id, base] of Object.entries(library.bases)) {
      if (base.stage !== current.stage) continue;
      const pill = button('', () => edit(next => model.changeBase(next, id), true), 'g4-choice-pill');
      pill.dataset.g4Focus = 'base:' + id;
      pill.setAttribute('aria-pressed', String(state.base === id));
      const title = document.createElement('strong');
      title.textContent = base.label;
      const sub = document.createElement('small');
      sub.textContent = baseSubtitles[id] || '';
      pill.append(title, sub);
      baseGrid.append(pill);
    }
    baseSec.append(baseGrid);

    const spSec = section('种族');
    if (current.speciesLock) {
      const note = document.createElement('span');
      note.className = 'g4-section-sub';
      note.textContent = '婴儿阶段仅有陆马形态（独角与翼在成长后才会出现）。';
      spSec.append(note);
    } else {
      const spRow = document.createElement('div');
      spRow.className = 'g4-species-row';
      for (const [id, label] of Object.entries(speciesLabels)) {
        const pill = button(label, () => edit(next => model.changeSpecies(next, id), true), 'g4-button g4-species-pill');
        pill.dataset.g4Focus = 'species:' + id;
        pill.setAttribute('aria-pressed', String(state.species === id));
        spRow.append(pill);
      }
      spSec.append(spRow);
    }

    const coatSec = section('毛色与轮廓', state.colors.coatOutline ? '当前使用手动轮廓色' : '自动依体色智能计算 G4 轮廓色');
    const fields = row(coatSec);
    color(fields, '体色', state.colors.coat, (next, hex) => { next.colors.coat = hex; });
    toggle(fields, '手动描边色', !!state.colors.coatOutline, (next, manual) => {
      next.colors.coatOutline = manual ? '#85588f' : null;
    });
    if (state.colors.coatOutline) {
      color(fields, '体色描边', state.colors.coatOutline, (next, hex) => { next.colors.coatOutline = hex; });
    }
    if (state.base === 'draft' || state.base === 'teen-stallion') {
      toggle(fields, '自定义绒蹄毛色', !!state.colors.fetlock, (next, manual) => {
        next.colors.fetlock = manual ? '#d5bf97' : null;
      });
      if (state.colors.fetlock) {
        color(fields, '绒蹄色', state.colors.fetlock, (next, hex) => { next.colors.fetlock = hex; });
      }
    }
    swatchBar(coatSec, PonyChatG4CreatorState.coatSwatches, state.colors.coat, hex => {
      edit(next => { next.colors.coat = hex; }, true);
    });

    for (const [slot, title, kinds] of [
      ['horn', '独角与魔法发光', ['unicorn', 'alicorn']], ['wing', '翅膀样式', ['pegasus', 'alicorn']]
    ]) {
      if (!kinds.includes(state.species) || model.slotDisabled(state.base, slot)) continue;
      const group = section(title, slot === 'horn' ? '支持独角配色、魔法发光光环与光色自定义' : '');
      parts(group, slot, false);
      palette(group, slot);
      if (slot === 'horn') {
        const magicBox = document.createElement('div');
        magicBox.className = 'g4-vfx-subcard';
        const magicRow = row(magicBox);
        toggle(magicRow, '✨ 预览魔法发光效果', Boolean(state.magicGlow), (next, checked) => {
          next.magicGlow = checked;
          if (renderer) renderer.setMagicGlow(checked, next.colors.magic);
        });
        color(magicRow, '魔法光色', state.colors.magic || '#7dd1f5', (next, hex) => {
          next.colors.magic = hex;
          if (renderer) renderer.setMagicGlow(Boolean(next.magicGlow), hex);
        });
        const magicSwatches = PonyChatG4CreatorState.magicSwatches || [
          { hex: '#7dd1f5', label: '冰蓝星芒' },
          { hex: '#e57bff', label: '暮光紫辉' },
          { hex: '#ffe066', label: '炽日金光' },
          { hex: '#6ef0a8', label: '翠玉灵辉' },
          { hex: '#ff7a9e', label: '樱桃粉光' },
          { hex: '#a5b4fc', label: '月华靛蓝' },
          { hex: '#ff9f43', label: '暖阳橙焰' }
        ];
        swatchBar(magicBox, magicSwatches, state.colors.magic || '#7dd1f5', hex => {
          edit(next => {
            next.colors.magic = hex;
            next.magicGlow = true;
            if (renderer) renderer.setMagicGlow(true, hex);
          }, true);
        });
        group.append(magicBox);
      }
    }
  }

  function drawMane() {
    palette(section('鬃毛配色', '点击色点可一键切换自定义主色'), 'mane', PonyChatG4CreatorState.maneSwatches);
    const ethSec = section('星空 / 极光飘逸特效 (Ethereal Sparkle)', '为鬃毛与尾巴添加动态闪烁星光流辉');
    pillRow(ethSec, etherealLabels, state.ethereal || '', 'ethereal', id => {
      edit(next => {
        next.ethereal = id;
        if (renderer) renderer.setEthereal(id);
      }, true);
      say(id ? `已开启飘逸特效：${etherealLabels.find(([k]) => k === id)?.[1] || id}` : '已关闭星空 / 极光特效');
    });
    for (const [slot, title] of [['mane-front', '前鬃 / 刘海'], ['mane-back', '后鬃'], ['mane-far', '远侧发束']]) {
      if (library.parts.some(part => part.slot === slot && !part.hidden)) parts(section(title), slot);
    }
  }

  function drawTail() {
    const group = section('尾巴配色');
    toggle(row(group), '跟随鬃毛配色', state.tailFollowsMane, (next, checked) => { next.tailFollowsMane = checked; });
    if (!state.tailFollowsMane) palette(group, 'tail', PonyChatG4CreatorState.maneSwatches);
    parts(section('尾巴款式'), 'tail');
  }

  function optionalEyeColor(parent, key, title, fallback) {
    toggle(parent, '自定义' + title, !!state.colors[key], (next, checked) => {
      next.colors[key] = checked ? fallback : null;
    });
    if (state.colors[key]) color(parent, title, state.colors[key], (next, hex) => { next.colors[key] = hex; });
  }

  function pillRow(parent, items, current, focusPrefix, onPick, extraButton = null) {
    const bar = document.createElement('div');
    bar.className = 'g4-pill-row';
    bar.setAttribute('role', 'group');
    for (const [id, label] of items) {
      const btn = button(label, () => onPick(id), 'g4-button g4-compact-pill');
      btn.dataset.g4Focus = `${focusPrefix}:${id}`;
      btn.setAttribute('aria-pressed', String(current === id));
      bar.append(btn);
    }
    if (extraButton) bar.append(extraButton);
    parent.append(bar);
    return bar;
  }

  function drawFace() {
    const viewSec = section('头部视角', '手动切换 90° 正侧脸 / 45° 半侧脸，全 9 体型原生适配');
    pillRow(viewSec, headViewLabels, state.headView || 'side', 'head-view', id => {
      edit(next => { next.headView = id; }, true);
    });

    const eyes = section('眼型与瞳色', state.headView === '3q'
      ? '45° 原生双目同步视线与眨眼，双瞳统一配色'
      : '支持官方 S07E13 眨眼动画与自动体色眼睑');
    const fields = row(eyes);
    optionalEyeColor(fields, 'eye', '瞳色', '#3cdbcb');
    if (state.headView !== '3q') optionalEyeColor(fields, 'eyeFar', '远侧瞳色', '#50a5a9');
    optionalEyeColor(fields, 'eyeShadow', '眼影', '#a977d8');
    toggle(fields, '自动眨眼', state.blink, (next, checked) => { next.blink = checked; });
    swatchBar(eyes, PonyChatG4CreatorState.eyeSwatches, state.colors.eye, hex => {
      edit(next => { next.colors.eye = hex; }, true);
    });
    parts(eyes, 'eye', false);

    const detail = state.eyeDetail || PonyChatG4CreatorState.defaultEyeDetail;
    const pupilSec = section('眼珠与视线', '独立视线移动与多款瞳孔造型');
    const gazeBar = document.createElement('div');
    gazeBar.className = 'g4-pill-row';
    gazeBar.setAttribute('role', 'group');
    for (const item of gazePresets) {
      const btn = button(item.label, () => edit(next => {
        next.eyeDetail.gazeX = item.x;
        next.eyeDetail.gazeY = item.y;
      }, true), 'g4-button g4-compact-pill');
      btn.dataset.g4Focus = 'gaze:' + item.id;
      btn.setAttribute('aria-pressed', String(Math.abs(detail.gazeX - item.x) < 0.01 && Math.abs(detail.gazeY - item.y) < 0.01));
      gazeBar.append(btn);
    }
    pupilSec.append(gazeBar);

    const gazeFields = row(pupilSec);
    slider(gazeFields, '水平视线', detail.gazeX, -6, 6, 0.5, (next, v) => { next.eyeDetail.gazeX = v; });
    slider(gazeFields, '垂直视线', detail.gazeY, -6, 6, 0.5, (next, v) => { next.eyeDetail.gazeY = v; });

    pillRow(pupilSec, pupilShapeLabels, detail.pupilShape, 'pupil-shape', id => {
      edit(next => { next.eyeDetail.pupilShape = id; }, true);
    });

    const pupilFields = row(pupilSec);
    slider(pupilFields, '瞳孔大小', detail.pupilScale, 0.45, 1.55, 0.05, (next, v) => { next.eyeDetail.pupilScale = v; });
    toggle(pupilFields, '自定义瞳孔色', !!detail.pupilColor, (next, checked) => {
      next.eyeDetail.pupilColor = checked ? '#1c112b' : null;
    });
    if (detail.pupilColor) {
      color(pupilFields, '瞳孔色', detail.pupilColor, (next, hex) => { next.eyeDetail.pupilColor = hex; });
    }
    const resetPupil = button('重置眼珠', () => edit(next => {
      const d = PonyChatG4CreatorState.defaultEyeDetail;
      next.eyeDetail.gazeX = d.gazeX;
      next.eyeDetail.gazeY = d.gazeY;
      next.eyeDetail.pupilShape = d.pupilShape;
      next.eyeDetail.pupilScale = d.pupilScale;
      next.eyeDetail.pupilColor = d.pupilColor;
    }, true), 'g4-button g4-compact-pill');
    resetPupil.dataset.g4Focus = 'pupil-reset';
    pupilFields.append(resetPupil);

    const hlSec = section('眼部高光', '样式、位置、透明度与色调独立调节');
    pillRow(hlSec, highlightStyleLabels, detail.highlightStyle, 'hl-style', id => {
      edit(next => { next.eyeDetail.highlightStyle = id; }, true);
    });
    const hlFields = row(hlSec);
    slider(hlFields, '高光水平', detail.highlightX, -6, 6, 0.5, (next, v) => { next.eyeDetail.highlightX = v; });
    slider(hlFields, '高光垂直', detail.highlightY, -6, 6, 0.5, (next, v) => { next.eyeDetail.highlightY = v; });
    slider(hlFields, '高光大小', detail.highlightScale, 0.4, 1.6, 0.05, (next, v) => { next.eyeDetail.highlightScale = v; });
    slider(hlFields, '不透明度', detail.highlightOpacity, 0, 1, 0.05, (next, v) => { next.eyeDetail.highlightOpacity = v; });
    color(hlFields, '高光色调', detail.highlightColor, (next, hex) => { next.eyeDetail.highlightColor = hex; });
    const resetHl = button('重置高光', () => edit(next => {
      const d = PonyChatG4CreatorState.defaultEyeDetail;
      next.eyeDetail.highlightStyle = d.highlightStyle;
      next.eyeDetail.highlightX = d.highlightX;
      next.eyeDetail.highlightY = d.highlightY;
      next.eyeDetail.highlightScale = d.highlightScale;
      next.eyeDetail.highlightOpacity = d.highlightOpacity;
      next.eyeDetail.highlightColor = d.highlightColor;
    }, true), 'g4-button g4-compact-pill');
    resetHl.dataset.g4Focus = 'hl-reset';
    hlFields.append(resetHl);
    swatchBar(hlSec, highlightSwatches, detail.highlightColor, hex => {
      edit(next => { next.eyeDetail.highlightColor = hex; }, true);
    });

    const ear = state.ear || PonyChatG4CreatorState.defaultEar;
    const earSec = section('耳朵姿态与样式', '绕耳根自然旋转，与左侧快捷耳姿双向同步，支持幻形灵鳍耳');
    const flickBtn = button('✨ 抖耳朵', () => {
      renderer.triggerEarFlick();
    }, 'g4-button g4-compact-pill');
    flickBtn.dataset.g4Focus = 'ear-flick';
    pillRow(earSec, earPoseLabels, ear.pose, 'ear-pose', id => {
      edit(next => { next.ear.pose = id; }, true);
    }, flickBtn);
    pillRow(earSec, earStyleLabels, ear.style, 'ear-style', id => {
      edit(next => { next.ear.style = id; }, true);
    });
    const earFields = row(earSec);
    slider(earFields, '微调角度', ear.angle, -35, 45, 1, (next, v) => { next.ear.angle = v; });
    slider(earFields, '耳朵大小', ear.scale, 0.75, 1.25, 0.02, (next, v) => { next.ear.scale = v; });
    slider(earFields, '水平偏移', ear.x, -8, 8, 0.5, (next, v) => { next.ear.x = v; });
    slider(earFields, '垂直偏移', ear.y, -8, 8, 0.5, (next, v) => { next.ear.y = v; });
    const resetEar = button('重置耳朵', () => edit(next => {
      next.ear = { ...PonyChatG4CreatorState.defaultEar };
    }, true), 'g4-button g4-compact-pill');
    resetEar.dataset.g4Focus = 'ear-reset';
    earFields.append(resetEar);

    parts(section('嘴型与表情', '全 9 体型均配齐官方 DHX 多表情嘴型'), 'mouth');
    parts(section('面部特征', 'S07E13 柔光腮红与雀斑'), 'face-mark');
  }

  async function uploadMark(input) {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const kind = /\.svg$/i.test(file.name) || file.type === 'image/svg+xml' ? 'svg' : 'png';
      if (file.size > (kind === 'svg' ? 500_000 : 1_048_576)) throw new Error('文件太大。');
      const data = kind === 'svg' ? await file.text() : await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(new Blob([file], { type: 'image/png' }));
      });
      const mark = model.validateMark({ kind, data });
      edit(next => { next.customMark = mark; }, true);
      say('已载入自定义可爱标志。');
    } catch (error) {
      say(error.message || '无法读取可爱标志。');
    } finally {
      input.value = '';
    }
  }

  function drawMark() {
    if (model.slotDisabled(state.base, 'cutie-mark')) {
      const note = section('可爱标志');
      const text = document.createElement('span');
      text.className = 'g4-section-sub';
      text.textContent = '婴儿阶段还没有获得可爱标志，长大后再来设计吧。';
      note.append(text);
      return;
    }
    const custom = section('自定义标志');
    const fields = row(custom);
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.png,.svg,image/png,image/svg+xml';
    field(fields, '上传 PNG / SVG', input);
    input.addEventListener('change', () => uploadMark(input));
    if (state.customMark) fields.append(button('移除上传图', () => edit(next => { next.customMark = null; }, true)));
    const group = section('标志位置与大小');
    position(group, 'cutie-mark', true);
    parts(section('矢量标志库'), 'cutie-mark');
  }

  function drawGear() {
    let shown = 0;
    for (const slot of ['hat', 'glasses', 'neck']) {
      if (model.slotDisabled(state.base, slot)) continue;
      shown += 1;
      const group = section(library.slots[slot].label);
      parts(group, slot);
      if (state.parts[slot]) {
        position(group, slot, false);
        palette(group, slot);
      }
    }
    if (!shown) {
      const note = section('配饰');
      const text = document.createElement('span');
      text.className = 'g4-section-sub';
      text.textContent = '婴儿阶段暂不支持佩戴配饰。';
      note.append(text);
    }
  }

  function drawPanel(keepPosition = false) {
    const focus = keepPosition && panel.contains(document.activeElement) && document.activeElement.dataset.g4Focus;
    const scroll = keepPosition ? panel.scrollTop : 0;
    const draw = { presets: drawPresets, body: drawBody, mane: drawMane, tail: drawTail, face: drawFace, mark: drawMark, gear: drawGear };
    panel.replaceChildren();
    panel.setAttribute('aria-labelledby', 'g4-tab-' + active);
    draw[active]();
    if (focus) Array.from(panel.querySelectorAll('[data-g4-focus]')).find(node => node.dataset.g4Focus === focus)?.focus({ preventScroll: true });
    panel.scrollTop = scroll;
  }

  let activateTabFn = null;

  function mountTabs() {
    const tablist = query('.g4-tabs');
    const nodes = tabs.map(([id, label]) => {
      const tab = button(label, () => activate(id));
      tab.id = 'g4-tab-' + id;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panel.id);
      tab.dataset.g4Tab = id;
      return tab;
    });
    function activate(id, focus = false) {
      active = id;
      for (const node of nodes) {
        const selected = node.dataset.g4Tab === id;
        node.tabIndex = selected ? 0 : -1;
        node.setAttribute('aria-selected', String(selected));
        if (selected && focus) node.focus();
      }
      drawPanel();
    }
    activateTabFn = activate;
    tablist.append(...nodes);
    tablist.addEventListener('keydown', event => {
      const idx = nodes.indexOf(event.target);
      if (idx < 0) return;
      const next = { ArrowLeft: idx - 1, ArrowRight: idx + 1, Home: 0, End: nodes.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      activate(tabs[(next + tabs.length) % tabs.length][0], true);
    });
    activate(active);
  }

  async function copyConfig() {
    const textarea = query('#g4-code');
    textarea.value = PonyChatG4CreatorState.encode(state);
    try {
      await navigator.clipboard.writeText(textarea.value);
      say('已复制当前配置。');
    } catch {
      textarea.focus();
      textarea.select();
      say(document.execCommand('copy') ? '已复制当前配置。' : '已选中配置码，可手动复制。');
    }
  }

  const assetVersion = '20261205-dhx10';

  async function readLibrary() {
    if (libraryUrl.protocol !== 'file:') {
      return Promise.all(['library.json', 'svg-bundle.json'].map(async name => {
        const url = new URL(name, libraryUrl);
        url.searchParams.set('v', assetVersion);
        const response = await fetch(url, { cache: 'no-store' });
        if (!response.ok) throw new Error(name + ' HTTP ' + response.status);
        return response.json();
      }));
    }
    return new Promise((resolve, reject) => {
      const local = document.createElement('script');
      local.src = new URL('library.local.js', libraryUrl);
      local.onload = () => {
        local.remove();
        resolve([window.PonyChatG4PartsData, window.PonyChatG4SvgBundle]);
      };
      local.onerror = () => {
        local.remove();
        reject(new Error('G4 local library could not be loaded'));
      };
      document.head.append(local);
    });
  }

  function load() {
    if (library || loading) return;
    say('正在载入 S07E13 矢量部件…');
    retry.hidden = true;
    loading = readLibrary().then(([data, bundle]) => {
      if (data?.version !== 2 || !bundle) throw new Error('Unsupported G4 library format');
      library = data;
      renderer = PonyChatG4Renderer.create(stage, library, bundle);
      model = PonyChatG4CreatorState.create(library, PonyChatG4Renderer.sanitizeMark);
      const params = new URLSearchParams(location.search);
      const reqPreset = params.get('preset');
      const reqTab = params.get('tab');
      const reqView = params.get('view');
      const reqAnim = params.get('anim');
      const reqTalk = params.get('talk');
      const reqExpr = params.get('expr');
      const reqBg = params.get('bg');
      const reqMagic = params.get('magic');
      const reqEthereal = params.get('ethereal');
      const reqOverlays = params.get('overlays');
      const initialPreset = library.presets.find(preset => preset.id === reqPreset) ||
        library.presets.find(preset => preset.id === library.defaultPreset) || library.presets[0];
      if (reqTab && tabs.some(([id]) => id === reqTab)) active = reqTab;
      const clips = window.PonyChatG4RigRuntime?.CLIPS;
      const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
      activeAnim = reqAnim && clips && Object.hasOwn(clips, reqAnim)
        ? reqAnim
        : (reducedMotion ? 'static' : 'idle');
      talkEnabled = reqTalk === '1' || reqTalk === 'true';
      activePresetId = initialPreset?.id || null;
      derivedFromPreset = Boolean(initialPreset);
      state = model.normalize({
        ...initialPreset,
        name: initialPreset?.name || initialPreset?.label || defaultOcName,
        subtitle: initialPreset?.subtitle || '',
        ...(reqView === '3q' || reqView === 'side' ? { headView: reqView } : {}),
        ...(reqExpr ? { expression: reqExpr } : {}),
        ...(reqBg ? { background: reqBg } : {}),
        ...(reqMagic === '1' || reqMagic === 'true' ? { magicGlow: true } : {}),
        ...(reqEthereal ? { ethereal: reqEthereal } : {}),
        ...(reqOverlays ? { overlays: reqOverlays.split(',').map(s => s.trim()).filter(Boolean) } : {})
      });
      history = PonyChatG4CreatorState.history(state);
      studioBadge.textContent = `G4 骨骼工坊 · ${Object.keys(library.bases).length}体型 · ${library.parts.length}精校部件 · 90°/45°`;
      fillSelect(bgSelect, Object.entries(backgrounds), state.background);
      mountTabs();
      syncToolbar();
      renderer.render(state);
      renderer.setTalk(talkEnabled);
      renderer.setAnimation(activeAnim, { resetTime: true });
      syncBlink();
      renderSavedOcStrip();
      workspace.inert = false;
      say(`已就绪 · 当前预设：${initialPreset?.label || ''}`);
    }).catch(error => {
      library = undefined;
      say('矢量部件未能载入。');
      retry.hidden = false;
      console.error(error);
    }).finally(() => { loading = undefined; });
  }

  function open() {
    if (!dialog.open) dialog.showModal();
    load();
    if (renderer) {
      renderer.resumeAnimation?.();
      syncBlink();
    }
  }

  function allExportControls() {
    return dialog.querySelectorAll('[data-g4-export], [data-g4-action="export-gif"], [data-g4-action="export-atlas"]');
  }

  entry.addEventListener('click', open);
  query('[data-g4-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (renderer) {
      renderer.pauseAnimation?.();
      syncBlink();
    }
    entry.focus();
  });
  retry.addEventListener('click', load);

  // Live Character Name & Subtitle Inputs
  nameInput.addEventListener('input', () => {
    if (!state) return;
    state.name = nameInput.value.slice(0, 32);
    isSavedClean = false;
    syncNameplateAndIdentity();
  });
  nameInput.addEventListener('change', () => {
    if (!state) return;
    edit(next => { next.name = nameInput.value.trim().slice(0, 32); });
  });
  subtitleInput.addEventListener('input', () => {
    if (!state) return;
    state.subtitle = subtitleInput.value.slice(0, 48);
    isSavedClean = false;
    syncNameplateAndIdentity();
  });
  subtitleInput.addEventListener('change', () => {
    if (!state) return;
    edit(next => { next.subtitle = subtitleInput.value.trim().slice(0, 48); });
  });

  // Click-to-Boop Stage Interaction
  previewWrap.addEventListener('click', event => {
    if (!renderer || event.target.closest('.g4-stage-overlay')) return;
    renderer.triggerBoop();
    say('击蹄互动！✨');
  });

  // Stage Toolbar Controls
  bgSelect.addEventListener('change', () => edit(next => { next.background = bgSelect.value; }));
  avatarSelect.addEventListener('change', () => edit(next => { next.portraitBackground = avatarSelect.value; }));
  action('flip').addEventListener('click', () => edit(next => { next.facing = next.facing === 'left' ? 'right' : 'left'; }));
  action('nameplate').addEventListener('click', () => {
    showNameplate = !showNameplate;
    syncNameplateAndIdentity();
    say(showNameplate ? '已显示悬浮昵称（导出 PNG / GIF 同步包含）' : '已隐藏悬浮昵称');
  });
  action('magic').addEventListener('click', () => {
    if (!state || !model) return;
    const baseMeta = library.bases[state.base];
    if (baseMeta?.speciesLock || model.slotDisabled(state.base, 'horn')) {
      say('当前婴儿素体暂不支持独角施法，请切换成长阶段或独角兽 / 天角兽。');
      return;
    }
    const hasHorn = state.species === 'unicorn' || state.species === 'alicorn';
    if (!hasHorn) {
      const nextSpecies = state.species === 'pegasus' ? 'alicorn' : 'unicorn';
      edit(next => {
        model.changeSpecies(next, nextSpecies);
        next.magicGlow = true;
        if (renderer) renderer.setMagicGlow(true, next.colors.magic);
      }, active === 'body');
      say(`已自动切换为${speciesLabels[nextSpecies]}并开启独角魔法发光 ✨`);
      return;
    }
    const nextGlow = !state.magicGlow;
    edit(next => {
      next.magicGlow = nextGlow;
      if (renderer) renderer.setMagicGlow(nextGlow, next.colors.magic);
    }, active === 'body');
    say(nextGlow ? '已开启独角魔法发光 ✨' : '已关闭独角魔法发光');
  });

  for (const viewBtn of dialog.querySelectorAll('[data-g4-head-view]')) {
    viewBtn.addEventListener('click', () => {
      const targetView = viewBtn.dataset.g4HeadView;
      if (state.headView === targetView) return;
      edit(next => { next.headView = targetView; }, active === 'face');
    });
  }

  // Collapsible Drawer: Poses, Expressions, Talk, Overlays, Quick Ear Poses
  for (const animBtn of dialog.querySelectorAll('[data-g4-anim]')) {
    animBtn.addEventListener('click', () => {
      const clip = animBtn.dataset.g4Anim;
      activeAnim = clip;
      state.breathing = clip !== 'static';
      if (renderer) renderer.setAnimation(clip, { resetTime: true });
      syncToolbar();
      const label = window.PonyChatG4RigRuntime?.CLIPS?.[clip]?.label || clip;
      say(`动画姿态：${label}`);
    });
  }
  for (const exprBtn of dialog.querySelectorAll('[data-g4-expr]')) {
    exprBtn.addEventListener('click', () => {
      const expr = exprBtn.dataset.g4Expr;
      edit(next => {
        next.expression = expr;
        if (renderer) renderer.setExpression(expr);
      });
      const label = expressionPills.find(([id]) => id === expr)?.[1] || expr;
      say(`表情预览：${label}`);
    });
  }
  action('talk').addEventListener('click', () => {
    talkEnabled = !talkEnabled;
    if (renderer) renderer.setTalk(talkEnabled);
    syncToolbar();
    say(talkEnabled ? '已开启说话口型同步' : '已关闭说话口型同步');
  });
  for (const ovBtn of dialog.querySelectorAll('[data-g4-overlay]')) {
    ovBtn.addEventListener('click', () => {
      const ov = ovBtn.dataset.g4Overlay;
      edit(next => {
        const set = new Set(Array.isArray(next.overlays) ? next.overlays : []);
        if (set.has(ov)) set.delete(ov);
        else set.add(ov);
        next.overlays = [...set];
        if (renderer) renderer.setOverlays(next.overlays);
      });
      const activeNames = (state.overlays || []).map(id => overlayPills.find(([k]) => k === id)?.[1] || id);
      say(activeNames.length ? `叠加特效：${activeNames.join(' · ')}` : '已关闭叠加特效');
    });
  }
  action('clear-overlays').addEventListener('click', () => {
    if (!state.overlays?.length) return;
    edit(next => {
      next.overlays = [];
      if (renderer) renderer.setOverlays([]);
    });
    say('已清除全部叠加特效');
  });
  for (const earBtn of dialog.querySelectorAll('[data-g4-ear-pose]')) {
    earBtn.addEventListener('click', () => {
      const pose = earBtn.dataset.g4EarPose;
      edit(next => { next.ear.pose = pose; }, active === 'face');
      const label = earPoseLabels.find(([id]) => id === pose)?.[1] || pose;
      say(`耳朵姿态：${label}`);
    });
  }
  action('ear-flick').addEventListener('click', () => {
    if (renderer) renderer.triggerEarFlick();
    say('抖耳朵动画 ✨');
  });

  action('blink').addEventListener('click', () => edit(next => { next.blink = !next.blink; }, active === 'face'));
  action('guide').addEventListener('click', () => edit(next => { next.avatarGuide = !next.avatarGuide; }));
  for (const zoomBtn of dialog.querySelectorAll('[data-g4-zoom]')) {
    zoomBtn.addEventListener('click', () => {
      const raw = zoomBtn.dataset.g4Zoom;
      edit(next => {
        next.zoom = raw === 'reset' ? 1 : Math.round(Math.min(1.6, Math.max(0.85, (next.zoom || 1) + Number(raw))) * 100) / 100;
      });
    });
  }

  // New Blank OC & Save OC to Visual Strip
  action('new-oc').addEventListener('click', () => {
    if (!model) return;
    const fresh = model.normalize({
      name: defaultOcName,
      subtitle: '',
      base: 'mare',
      species: 'earth',
      headView: state.headView,
      background: state.background,
      portraitBackground: state.portraitBackground,
      blink: state.blink,
      breathing: state.breathing,
      avatarGuide: state.avatarGuide,
      zoom: 1,
      colors: {
        coat: '#f2eef7',
        eye: '#5a78d6',
        mane: { mode: 'custom', primary: '#6353a3', secondary: '#9a84db', accent: '#f7c5df' }
      },
      tailFollowsMane: true,
      parts: { hat: null, glasses: null, neck: null, 'face-mark': null, 'cutie-mark': null }
    });
    apply(fresh, true, { presetId: null, derivedFromPreset: false, savedOcId: null, savedClean: false });
    nameInput.focus();
    nameInput.select();
    say('已新建空白原创小马，自由发挥吧 ✨');
  });

  action('save-oc').addEventListener('click', async () => {
    if (!state || !renderer) return;
    const saveBtn = action('save-oc');
    saveBtn.disabled = true;
    try {
      const cleanName = (state.name || '').trim() || defaultOcName;
      state.name = cleanName;
      state.subtitle = (state.subtitle || '').trim();
      const code = PonyChatG4CreatorState.encode(state);
      let thumb = '';
      try {
        if (typeof PonyChatG4CreatorExport.renderThumbnailDataUrl === 'function') {
          thumb = await PonyChatG4CreatorExport.renderThumbnailDataUrl(stage, renderer, state, 128);
        }
      } catch (thumbErr) {
        console.warn('G4 OC thumbnail fallback:', thumbErr);
      }
      const list = readSavedOcs();
      const existingIdx = activeSavedOcId ? list.findIndex(item => item.id === activeSavedOcId) : -1;
      const reuseExisting = existingIdx >= 0 && list[existingIdx].name === cleanName;
      const entryId = reuseExisting ? list[existingIdx].id : ('g4oc-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6));
      const record = {
        id: entryId,
        name: cleanName,
        subtitle: state.subtitle,
        base: state.base,
        species: state.species,
        code,
        thumb,
        updatedAt: Date.now()
      };
      const filtered = list.filter(item => item.id !== entryId);
      filtered.unshift(record);
      writeSavedOcs(filtered);
      activeSavedOcId = entryId;
      isSavedClean = true;
      derivedFromPreset = false;
      syncNameplateAndIdentity();
      renderSavedOcStrip();
      say(`已保存角色「${cleanName}」到我的 G4 原创小马！`);
    } catch (error) {
      say('本地存储空间不足或不可用，无法保存。');
      console.error(error);
    } finally {
      saveBtn.disabled = false;
    }
  });

  // Right Bar: Random, Undo/Redo, Share Code
  action('random').addEventListener('click', () => {
    const next = model.randomize(state);
    next.name = defaultOcName;
    next.subtitle = '';
    apply(next, true, { presetId: null, derivedFromPreset: false, savedOcId: null, savedClean: false });
    say('已随机捏出一只 G4 小马 🎲');
  });
  action('undo').addEventListener('click', () => apply(history.undo(), false, { presetId: null }));
  action('redo').addEventListener('click', () => apply(history.redo(), false, { presetId: null }));
  action('share').addEventListener('click', () => {
    const share = query('#g4-share');
    share.hidden = !share.hidden;
    action('share').setAttribute('aria-expanded', String(!share.hidden));
    if (!share.hidden) query('#g4-code').focus();
  });
  action('copy').addEventListener('click', copyConfig);
  action('import').addEventListener('click', () => {
    try {
      const decoded = model.normalize(PonyChatG4CreatorState.decode(query('#g4-code').value));
      if (!decoded.name) decoded.name = defaultOcName;
      apply(decoded, true, { presetId: null, derivedFromPreset: false, savedOcId: null, savedClean: false });
      say('已导入配置。');
    } catch (error) {
      say(error instanceof SyntaxError ? '无法读取此配置码。' : error.message || '无法导入配置。');
    }
  });
  action('export-json').addEventListener('click', () => {
    try {
      PonyChatG4CreatorExport.exportJson(state);
      say('已导出 g4-pony.json 配置文件。');
    } catch (error) {
      say('导出 JSON 失败，请重试。');
      console.error(error);
    }
  });
  const jsonFileInput = query('[data-g4-json-file]');
  action('import-json').addEventListener('click', () => jsonFileInput.click());
  jsonFileInput.addEventListener('change', async () => {
    const file = jsonFileInput.files?.[0];
    if (!file) return;
    try {
      if (file.size > 2_500_000) throw new Error('配置文件太大。');
      const text = await file.text();
      const decoded = model.normalize(PonyChatG4CreatorState.decode(text));
      if (!decoded.name) decoded.name = defaultOcName;
      apply(decoded, true, { presetId: null, derivedFromPreset: false, savedOcId: null, savedClean: false });
      query('#g4-code').value = text.length <= 200_000 ? text : PonyChatG4CreatorState.encode(state);
      say(`已导入配置文件：${file.name}`);
    } catch (error) {
      say(error instanceof SyntaxError ? 'JSON 文件格式不正确。' : error.message || '无法导入 JSON 文件。');
    } finally {
      jsonFileInput.value = '';
    }
  });

  // Exports: PNG, Portrait, SVG, Animated GIF, 512 Atlas
  for (const control of dialog.querySelectorAll('[data-g4-export]')) {
    control.addEventListener('click', async () => {
      const controls = allExportControls();
      controls.forEach(node => { node.disabled = true; });
      say('正在生成高清图片…');
      try {
        renderer.render(state);
        const isNative = await PonyChatG4CreatorExport.save(stage, renderer, state, control.dataset.g4Export, {
          showNameplate
        });
        say(isNative ? '请选择保存位置。' : '已生成下载文件。');
      } catch (error) {
        say('导出失败，请重试。');
        console.error(error);
      } finally {
        controls.forEach(node => { node.disabled = false; });
      }
    });
  }

  action('export-gif').addEventListener('click', async () => {
    const controls = allExportControls();
    controls.forEach(node => { node.disabled = true; });
    say('正在准备渲染高清动图 GIF…');
    try {
      renderer.render(state);
      const res = await PonyChatG4CreatorExport.exportGif(stage, renderer, state, {
        size: 360,
        showNameplate,
        onProgress(done, total) {
          say(`正在渲染高清动图 GIF (${done}/${total})…`);
        }
      });
      say(res.isNative ? '请选择保存位置。' : `已导出高清动图 ${res.filename}（${res.frameCount} 帧 · ${res.width}×${res.height}）`);
    } catch (error) {
      say(error.message || '导出动图 GIF 失败，请重试。');
      console.error(error);
    } finally {
      controls.forEach(node => { node.disabled = false; });
    }
  });

  action('export-atlas').addEventListener('click', async () => {
    const controls = allExportControls();
    controls.forEach(node => { node.disabled = true; });
    say('正在烘焙 512×512 骨骼贴图集…');
    try {
      if (!window.PonyChatG4AtlasBaker) throw new Error('贴图集烘焙引擎未载入。');
      renderer.render(state);
      const res = await window.PonyChatG4AtlasBaker.exportAtlasFiles(stage, library, state, { size: 512, padding: 2 });
      say(`已烘焙 512×512 骨骼贴图集（${res.layerCount} 层 · ${res.texScale.toFixed(2)}x）`);
    } catch (error) {
      say(error.message || '烘焙贴图集失败，请重试。');
      console.error(error);
    } finally {
      controls.forEach(node => { node.disabled = false; });
    }
  });

  window.PonyChatG4Workshop = {
    open,
    getState: () => state,
    getRenderer: () => renderer,
    getStage: () => stage,
    activateTab: id => activateTabFn && activateTabFn(id)
  };

  if (new URLSearchParams(location.search).get('mode') === 'g4') open();
})();
