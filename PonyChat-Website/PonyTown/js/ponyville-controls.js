const PonyvilleControls = (function (global) {
  'use strict';

  const { EXPR_META } = PonyvilleActors;
  const { TIME_MODES, PonyvilleView } = PonyvilleRendering;
  const BOWLING_AIM_KEYS = ['Space', 'KeyR'];

  const HELD_ITEM_META = {
    apple:   { label: '🍎 嘴衔：甜苹果',   bubble: '叼起了一颗脆甜红苹果 🍎',     color: '#ff6b78' },
    quill:   { label: '🪶 嘴衔：羽毛笔',   bubble: '衔起了一支雪白金尖羽毛笔 🪶', color: '#9ecbff' },
    cupcake: { label: '🧁 嘴衔：纸杯蛋糕', bubble: '叼起了一块香甜纸杯蛋糕 🧁',   color: '#ff94cc' },
    flower:  { label: '🌸 嘴衔：鲜花束',   bubble: '衔起了一束清新鲜花 🌸',       color: '#ffb8e2' },
    book:    { label: '📖 嘴衔：小魔法书', bubble: '叼起了一本小魔法书 📖',       color: '#b48cff' },
    lantern: { label: '🏮 嘴衔：暖光提灯', bubble: '提起了暖光小提灯 🏮',         color: '#ffd466' },
    bowling_ball: { label: '🎳 嘴衔：保龄球', bubble: '衔着球走进标出的发球区 🎳', color: '#b498ff' }
  };

  const PICKUP_PROP_MAP = {
    apple_cart: 'apple',
    stall_apples: 'apple',
    stall_carrots: 'apple',
    stall_cheese: 'apple',
    stall_quills: 'quill',
    cafe_umbrella_table: 'cupcake',
    stall_bakery: 'cupcake',
    stall_honey: 'cupcake',
    stall_tea: 'cupcake',
    garden_bed: 'flower',
    stall_flowers: 'flower',
    stall_ribbons: 'flower',
    stall_toys: 'flower',
    flower_patch: 'flower',
    stone_planter: 'flower',
    book_cushion_pile: 'book',
    stall_books: 'book',
    stall_music: 'book',
    stall_lanterns: 'lantern',
    stall_pottery: 'lantern',
    stall_crystals: 'lantern',
    ground_lantern: 'lantern',
    // Legacy stall key aliases
    stall_red: 'apple',
    stall_blue: 'cupcake',
    stall_green: 'flower',
    stall_purple: 'lantern'
  };

  class PonyvilleControls extends PonyvilleView {
    togglePhotoMode(forceState) {
      this.photoMode = forceState !== undefined ? !!forceState : !this.photoMode;
      document.body.classList.toggle('photo-mode', this.photoMode);
      if (this.photoMode) {
        const chatInput = document.getElementById('chat-input');
        if (chatInput && document.activeElement === chatInput) chatInput.blur();
        this._closeDrawers();
        this._toggleExprPopover(false);
        this._toggleActionPopover(false);
        this.pinnedSign = null;
        if (this.signHint) this.signHint.hidden = true;
      }
      const btnPhoto = document.getElementById('btn-photo');
      if (btnPhoto) btnPhoto.classList.toggle('active', this.photoMode);
      const exitPill = document.getElementById('photo-exit-pill');
      if (exitPill) exitPill.hidden = !this.photoMode;
    }

    _syncHeldItemPill() {
      const pill = document.getElementById('held-item-pill');
      if (!pill) return;
      const item = this.player && this.player.heldItem;
      const meta = item && HELD_ITEM_META[item];
      if (meta) {
        const dropHint = this.isTouchDevice ? '点按放下' : 'Q 放下';
        pill.textContent = `${meta.label} (${dropHint})`;
        pill.hidden = false;
      } else {
        pill.textContent = '';
        pill.hidden = true;
      }
    }

    setHeldItem(itemId) {
      if (!itemId || !HELD_ITEM_META[itemId]) {
        this.dropHeldItem();
        return;
      }
      const meta = HELD_ITEM_META[itemId];
      this.player.heldItem = itemId;
      if (this.fx) {
        const m = this.player.getMuzzleWorldPos();
        this.fx.addSparkles(m.x, m.y, meta.color, 6);
      }
      this._syncHeldItemPill();
      this.player.say(meta.bubble, 2.8);
    }

    dropHeldItem() {
      if (!this.player.heldItem) return;
      const prev = HELD_ITEM_META[this.player.heldItem];
      this.player.heldItem = null;
      if (this.fx) {
        const m = this.player.getMuzzleWorldPos();
        this.fx.addSparkles(m.x, m.y, (prev && prev.color) || '#fff3c4', 4);
      }
      this._syncHeldItemPill();
      this.player.say('轻轻放下了嘴里的小物件 ✨', 2.2);
    }

    _hitTestCampfire(wx, wy) {
      const list = this.world && this.world.campfires;
      if (!list || !list.length) return null;
      let best = null;
      let bestD = 28;
      for (let i = 0; i < list.length; i++) {
        const cf = list[i];
        const d = Math.hypot(wx - cf.x, wy - (cf.y - 10));
        if (d <= bestD) {
          bestD = d;
          best = cf;
        }
      }
      return best;
    }

    _toggleCampfire(cf) {
      if (!cf) return;
      cf.lit = !cf.lit;
      if (cf.prop) {
        cf.prop.key = cf.lit ? 'campfire_lit' : 'campfire_unlit';
        cf.prop.sprite = this.world.getSprite(cf.prop.key);
      }
      this.player.facingRight = cf.x >= this.player.x;
      if (cf.lit) {
        if (this.fx) {
          this.fx.addSparkles(cf.x, cf.y - 10, '#ffae42', 10);
          if (this.fx.addEmber) {
            for (let i = 0; i < 6; i++) {
              this.fx.addEmber(cf.x + (Math.random() - 0.5) * 10, cf.y - 8);
            }
          }
        }
        this.player.say('点亮了温暖的篝火 🔥', 3.0);
      } else {
        if (this.fx) {
          this.fx.addSmoke(cf.x, cf.y - 10, '#cfd8e6');
          this.fx.addSmoke(cf.x + 2, cf.y - 12, '#dfe7f2');
        }
        this.player.say('轻轻熄灭了篝火 🌙', 3.0);
      }
    }

    _hitTestPickup(wx, wy) {
      let best = null;
      let bestD = Infinity;
      const scan = (arr) => {
        if (!arr) return;
        for (let i = 0; i < arr.length; i++) {
          const obj = arr[i];
          const itemId = PICKUP_PROP_MAP[obj.key];
          if (!itemId) continue;
          if (obj.key === 'flower_patch') {
            if (Math.hypot(this.player.x - obj.x, this.player.y - obj.y) > 55) continue;
          }
          const sp = obj.sprite;
          const baseCv = sp && (sp.canvas || (sp.frames && sp.frames[0]));
          let hit = false;
          let d = Infinity;
          if (obj.key.startsWith('stall_')) {
            if (this.isMarketPropClosed ? this.isMarketPropClosed(obj) : this.marketClosed) continue;
            if (Math.abs(wx - obj.x) <= 36 && wy >= obj.y - 54 && wy <= obj.y + 8) {
              hit = true;
              d = Math.hypot(wx - obj.x, wy - (obj.y - 18));
            }
          } else if (obj.key === 'apple_cart' || obj.key === 'cafe_umbrella_table') {
            if (Math.abs(wx - obj.x) <= 28 && wy >= obj.y - 42 && wy <= obj.y + 8) {
              hit = true;
              d = Math.hypot(wx - obj.x, wy - (obj.y - 16));
            }
          } else {
            const cx = baseCv ? (obj.x - sp.anchorX + baseCv.width * 0.5) : obj.x;
            const cy = baseCv ? (obj.y - sp.anchorY + baseCv.height * 0.5) : obj.y;
            d = Math.hypot(wx - cx, wy - cy);
            hit = d <= 22;
          }
          if (hit && d < bestD) {
            bestD = d;
            best = { obj, itemId, x: obj.x, y: obj.y };
          }
        }
      };
      scan(this.world.props);
      scan(this.world.decals);
      return best;
    }

    _handleCanvasTap(sxCss, syCss) {
      const chatInput = document.getElementById('chat-input');
      if (chatInput && document.activeElement === chatInput) chatInput.blur();
      this._toggleExprPopover(false);
      this._toggleActionPopover(false);

      const lx = sxCss / this.zoom;
      const ly = syCss / this.zoom;
      const camLeft = Math.round(this.camX - this.viewW / 2);
      const camTop = Math.round(this.camY - this.viewH / 2);
      const wx = camLeft + lx;
      const wy = camTop + ly;

      // 1. Character click: show nameplate & boop when close; clicking self resets gaze!
      const hit = this._hitTestActor(wx, wy);
      if (hit) {
        this.selectedActorId = hit.id;
        this.selectedNameTimer = 5.0;
        if (hit === this.player) {
          this.player.eyeLookTarget = null;
          return;
        }
        this.player.lookAtWorld(hit.x, hit.y - 30);
        if (Math.hypot(this.player.x - hit.x, this.player.y - hit.y) < 76) {
          this.triggerBoop();
        }
        return;
      }

      // 2. Indoor exit mat, sub-room portals, indoor interactables, exterior portals & special streetscape props!
      if (this.world.isInterior) {
        const ez = this.world.exitZone;
        if (ez && Math.hypot(wx - ez.x, wy - ez.y) <= ez.r + 14) {
          if (Math.hypot(this.player.x - ez.x, this.player.y - ez.y) <= 105) {
            this.exitInterior();
          } else {
            const hasParent = this.interiorStack && this.interiorStack.length > 0;
            this.player.say(hasParent ? '走到门口迎宾垫旁就可以返回大厅啦 🚪' : '走到门口迎宾垫旁就可以出门啦 🚪', 2.4);
          }
          return;
        }
        const iPortals = this.world.interiorPortals;
        if (iPortals && iPortals.length) {
          for (let i = 0; i < iPortals.length; i++) {
            const pt = iPortals[i];
            const pr = pt.r || 30;
            if (Math.hypot(wx - pt.x, wy - (pt.y - 6)) <= pr + 16) {
              this.player.lookAtWorld(pt.x, pt.y - 10);
              if (Math.hypot(this.player.x - pt.x, this.player.y - pt.y) <= pr + 68) {
                this.enterInterior(pt.targetId, pt);
              } else {
                this.player.say(`走到「${pt.label}」门口就能进去啦 🚪`, 2.4);
              }
              return;
            }
          }
        }
        const intHit = this.world.findNearbyInteractable && this.world.findNearbyInteractable(wx, wy, 40);
        if (intHit) {
          this.player.lookAtWorld(intHit.x, intHit.y - 12);
          if (Math.hypot(this.player.x - intHit.x, this.player.y - intHit.y) <= 115) {
            this._triggerInteractable(intHit);
          } else {
            this.player.say(`走近一点再查看「${intHit.label}」哦 ✨`, 2.4);
          }
          return;
        }
      } else {
        // Exterior Mane 6 doorways & Cloud-Walk Portal Pad!
        if (global.PonyvilleInteriors && global.PonyvilleInteriors.EXTERIOR_PORTALS) {
          const portals = global.PonyvilleInteriors.EXTERIOR_PORTALS;
          for (let i = 0; i < portals.length; i++) {
            const pt = portals[i];
            if (pt.requireFly && !(this.player.flying && this.player.canFly())) continue;
            if (Math.hypot(wx - pt.x, wy - (pt.y - 10)) <= pt.r + 18) {
              this.player.lookAtWorld(pt.x, pt.y - 16);
              if (Math.hypot(this.player.x - pt.x, this.player.y - pt.y) <= pt.r + 68) {
                this.enterInterior(pt.targetId, pt);
              } else {
                this.player.say(`走到「${pt.label}」门口就能进屋参观啦 🚪`, 2.6);
              }
              return;
            }
          }
        }
        // Special exterior interactive props (Noticeboard, Poison Joke, Cider Press, CMC Scooter Ramp!)
        const extSp = this._hitTestExteriorSpecial(wx, wy);
        if (extSp) {
          this.player.lookAtWorld(extSp.x, extSp.y - 14);
          if (Math.hypot(this.player.x - extSp.x, this.player.y - extSp.y) <= 110) {
            this._triggerExteriorSpecial(extSp);
          } else {
            this.player.say(`走近一点再看看「${extSp.label}」哦 ✨`, 2.4);
          }
          return;
        }
      }

      // 3. Signpost click: gaze & pin directional sign (when not in photo mode)
      const sign = !this.world.isInterior && global.PonyvilleLife.hitSign(this.world, wx, wy);
      if (sign) {
        this.player.lookAtWorld(wx, wy);
        if (!this.photoMode) this.pinnedSign = { sign, expires: this.globalTime + 4 };
        return;
      }

      // 4. Campfire click: toggle lit/unlit when close (<110px); otherwise gaze & gentle hint
      const cf = this._hitTestCampfire(wx, wy);
      if (cf) {
        this.player.lookAtWorld(cf.x, cf.y - 8);
        if (Math.hypot(this.player.x - cf.x, this.player.y - cf.y) < 110) {
          this._toggleCampfire(cf);
        } else {
          this.player.say('走近一点再点燃或熄灭篝火哦 🔥', 2.8);
        }
        return;
      }

      // 4. Compact pickupable prop/decal click: pick up or toggle mouth item when close (<105px)
      const pickup = this._hitTestPickup(wx, wy);
      if (pickup) {
        this.player.lookAtWorld(pickup.x, pickup.y - 10);
        if (Math.hypot(this.player.x - pickup.x, this.player.y - pickup.y) < 105) {
          this.player.facingRight = pickup.x >= this.player.x;
          if (this.player.heldItem === pickup.itemId) {
            this.dropHeldItem();
          } else {
            this.setHeldItem(pickup.itemId);
          }
        }
        return;
      }

      // 5. Empty ground/sky click: clear selected nameplate & direct player's eye gaze (NO auto-walk!)
      this.selectedActorId = null;
      this.selectedNameTimer = 0;
      this.player.lookAtWorld(wx, wy);
    }

    toggleFly() {
      if (!this.player.canFly()) {
        if (this.player.hasWings() && (this.player.charId === 'scootaloo' || (this.player.config && this.player.config.cannotFly))) {
          this.player.say('虽然我是天马，但小翅膀还飞不起来呢~ 🛹', 3.4);
        }
        return;
      }
      if (this.world.isInterior && !this.world.allowFly) {
        this.player.say('屋里天花板太低啦，出门再展翅飞翔吧~ 🏠', 2.8);
        return;
      }
      this.player.toggleFly(this.fx);
      this._syncHUD();
    }

    _hitTestExteriorSpecial(wx, wy) {
      const SPECS = {
        notice_board:     { r: 28, label: '小马谷广场公告栏' },
        cider_press:      { r: 30, label: '甜苹果酒压榨机' },
        cmc_scooter_ramp: { r: 30, label: '醒目露露的滑板坡道' },
        poison_joke:      { r: 26, label: '永恒自由森林剧毒玩笑花' }
      };
      const scan = (arr) => {
        if (!arr) return null;
        for (let i = 0; i < arr.length; i++) {
          const obj = arr[i];
          const sp = SPECS[obj.key];
          if (!sp) continue;
          if (Math.hypot(wx - obj.x, wy - (obj.y - 12)) <= sp.r) {
            return { key: obj.key, x: obj.x, y: obj.y, label: sp.label };
          }
        }
        return null;
      };
      return scan(this.world.props) || scan(this.world.decals);
    }

    _triggerExteriorSpecial(sp) {
      if (!sp) return;
      this.player.facingRight = sp.x >= this.player.x;
      if (sp.key === 'notice_board') {
        const doorHint = this.isTouchDevice ? '走到大门点按即可进屋哦' : '走到大门按 R 或点击即可进屋哦';
        const appleHint = this.isTouchDevice ? '走近苹果树点按「击蹄」' : '走近苹果树按 B 击蹄';
        const news = [
          `📰【小马谷日报】六主角住处现已全面开放参观！${doorHint}~ 🏠`,
          `📰【甜苹果园快讯】${appleHint}即可摇下新鲜脆甜红苹果！🍎`,
          '📰【云宝快讯】云草坪已开启紫悦的「云行咒彩虹传送阵」，陆马和独角兽也能登云做客啦！🌈',
          '📰【森林提醒】永恒自由森林入口长出了蓝色剧毒玩笑花，小心别踩到哦~ 🤧'
        ];
        this.player.say(news[this._noticeIdx % news.length], 5.2);
        this._noticeIdx++;
        this.fx.addSparkles(sp.x, sp.y - 24, '#ffe985', 8);
      } else if (sp.key === 'cider_press') {
        this.setHeldItem('apple');
        this.fx.addSparkles(sp.x, sp.y - 18, '#ffb84d', 12);
        this.player.say('咕嘟咕嘟——现榨甜苹果酒新鲜出炉，顺手叼颗甜苹果！🍺🍎', 3.6);
      } else if (sp.key === 'cmc_scooter_ramp') {
        this.fx.addSparkles(sp.x, sp.y - 14, '#ff9c42', 12);
        this.player.say('咻——醒目露露的滑板特技坡道！可爱标志童子军冲鸭！🛹⚡', 3.6);
      } else if (sp.key === 'poison_joke') {
        this.fx.addSparkles(sp.x, sp.y - 10, '#4da6ff', 14);
        this.player.expr = 'sneeze';
        this.player.exprAnimTimer = 0;
        this.player.say('阿嚏！碰到蓝色剧毒玩笑花了，快去找泽可拉配解药吧！💙🤧', 4.2);
        if (this.bgm) this.bgm.triggerSpecialTrack('lifting-the-curse', '蓝色剧毒玩笑花彩蛋', { durationMs: 28000 });
        this._syncHUD();
      }
    }

    _triggerInteractable(it) {
      if (!it) return;
      if (it.bowlingPickup) {
        this.bowling?.pickUp(it);
        return;
      }
      this.player.facingRight = it.x >= this.player.x;
      const col = it.fxColor || '#ffe985';
      if (it.fxKind === 'confetti') {
        const cols = ['#ff5c93', '#ffe459', '#66d9ff', '#94f06c', '#c77dff'];
        for (let k = 0; k < 5; k++) {
          this.fx.addSparkles(it.x + (k - 2) * 10, it.y - 18 - (k % 2) * 8, cols[k], 5);
        }
      } else if (it.fxKind === 'hearts') {
        this.fx.addHeart(it.x, it.y - 24, '#ff6ea6');
        this.fx.addSparkles(it.x, it.y - 16, col, 8);
      } else {
        this.fx.addSparkles(it.x, it.y - 16, col, 10);
      }
      if (it.pickupItem && HELD_ITEM_META[it.pickupItem]) {
        this.player.heldItem = it.pickupItem;
        this._syncHeldItemPill();
      }
      if (this.bgm && it.id && /cauldron|curse|potion|zecora/i.test(it.id)) {
        this.bgm.triggerSpecialTrack('lifting-the-curse', it.label || '驱散魔法诅咒', { durationMs: 32000 });
      }
      if (it.bubble) this.player.say(it.bubble, 4.4);
    }

    _findActivePrompt() {
      const px = this.player.x, py = this.player.y;
      if (this.world.isInterior) {
        const ez = this.world.exitZone;
        if (ez && Math.hypot(px - ez.x, py - ez.y) <= ez.r + 14) {
          if (this.interiorStack && this.interiorStack.length > 0) {
            const parentId = this.interiorStack[this.interiorStack.length - 1].id;
            const pMeta = global.PonyvilleInteriors && global.PonyvilleInteriors.getInteriorMeta
              ? global.PonyvilleInteriors.getInteriorMeta(parentId)
              : null;
            return { kind: 'exit', icon: '🚪', text: `返回「${(pMeta && pMeta.zhName) || '大厅'}」`, keyHint: 'R' };
          }
          return { kind: 'exit', icon: '🚪', text: '走出大门 · 返回小马谷', keyHint: 'R' };
        }
        const iPortals = this.world.interiorPortals;
        if (iPortals && iPortals.length) {
          let bestPt = null, bestD = Infinity;
          for (let i = 0; i < iPortals.length; i++) {
            const pt = iPortals[i];
            const d = Math.hypot(px - pt.x, py - pt.y);
            if (d <= (pt.r || 30) + 14 && d < bestD) {
              bestD = d;
              bestPt = pt;
            }
          }
          if (bestPt) {
            return { kind: 'enter', icon: bestPt.icon || '🚪', text: bestPt.prompt || `进入「${bestPt.label}」`, keyHint: 'R', portal: bestPt };
          }
        }
        const it = this.world.findNearbyInteractable && this.world.findNearbyInteractable(px, py, 56);
        if (it?.bowlingPickup && (this.bowling?.carrying || this.bowling?.shot)) return null;
        if (it) {
          return { kind: 'interactable', icon: it.icon || '✨', text: it.label, keyHint: 'R', target: it };
        }
        return null;
      }
      if (global.PonyvilleInteriors && global.PonyvilleInteriors.EXTERIOR_PORTALS) {
        const portals = global.PonyvilleInteriors.EXTERIOR_PORTALS;
        for (let i = 0; i < portals.length; i++) {
          const pt = portals[i];
          if (pt.requireFly && !(this.player.flying && this.player.canFly())) continue;
          if (Math.hypot(px - pt.x, py - pt.y) <= pt.r + 18) {
            return { kind: 'enter', icon: pt.cloudWalk ? '🌈' : '🚪', text: `进入「${pt.label}」`, keyHint: 'R', portal: pt };
          }
        }
      }
      const sp = this._hitTestExteriorSpecial(px, py);
      if (sp) {
        return { kind: 'ext_special', icon: '✨', text: sp.label, keyHint: 'R', target: sp };
      }
      return null;
    }

    _updateInteractPrompt() {
      const el = document.getElementById('interact-prompt');
      if (!el) return;
      if (this.photoMode || this.sceneFade) {
        this.activePrompt = null;
        el.hidden = true;
        return;
      }
      const p = this._findActivePrompt();
      this.activePrompt = p;
      if (!p) {
        el.hidden = true;
        return;
      }
      const hint = this.isTouchDevice ? '点按' : `${p.keyHint} / 点击`;
      const iconName = (p.kind === 'enter' || p.kind === 'exit') ? 'door' : 'sparkles';
      const svg = global.PonyChatIcons ? global.PonyChatIcons.svg(iconName) : '';
      const key = `${iconName}|${p.text}|${hint}`;
      if (el.dataset.promptKey !== key) {
        el.dataset.promptKey = key;
        el.innerHTML = `${svg}<span>${p.text} [${hint}]</span>`;
      }
      el.hidden = false;
    }

    _updateAutoDoorway(dt, kx, ky) {
      if (this.sceneFade) return;
      const lock = this._doorAutoLock || (this._doorAutoLock = { timer: 0, armed: true, originX: 0, originY: 0 });
      if (lock.timer > 0) lock.timer = Math.max(0, lock.timer - dt);
      const px = this.player.x, py = this.player.y;
      const moving = Math.hypot(kx, ky) > 0.12 || Math.hypot(this.player.vx, this.player.vy) > 6;

      if (this.world.isInterior) {
        const ez = this.world.exitZone;
        const dExit = ez ? Math.hypot(px - ez.x, py - ez.y) : Infinity;
        const iPortals = this.world.interiorPortals || [];
        let nearestIntD = Infinity;
        let hitIntPortal = null;
        for (let i = 0; i < iPortals.length; i++) {
          const pt = iPortals[i];
          const d = Math.hypot(px - pt.x, py - pt.y);
          if (d < nearestIntD) { nearestIntD = d; hitIntPortal = pt; }
        }
        const minDoorD = Math.min(dExit, nearestIntD);
        if (!lock.armed && lock.timer <= 0 && (minDoorD > 26 || (ky > 0.15 && dExit <= 22))) {
          lock.armed = true;
        }
        if (lock.armed && lock.timer <= 0) {
          if (ez && dExit <= 18 && (ky > 0.08 || (moving && dExit <= 14))) {
            this.exitInterior();
            return;
          }
          if (hitIntPortal && nearestIntD <= (hitIntPortal.autoR || 16) && moving) {
            this.enterInterior(hitIntPortal.targetId, hitIntPortal);
            return;
          }
        }
        return;
      }

      if (!global.PonyvilleInteriors || !global.PonyvilleInteriors.EXTERIOR_PORTALS) return;
      const portals = global.PonyvilleInteriors.EXTERIOR_PORTALS;
      let nearestD = Infinity;
      let hitPortal = null;
      for (let i = 0; i < portals.length; i++) {
        const pt = portals[i];
        if (pt.requireFly && !(this.player.flying && this.player.canFly())) continue;
        const d = Math.hypot(px - pt.x, py - pt.y);
        if (d < nearestD) { nearestD = d; hitPortal = pt; }
      }
      if (!lock.armed && lock.timer <= 0 && (nearestD > 28 || (ky < -0.15 && nearestD <= 22))) {
        lock.armed = true;
      }
      if (lock.armed && lock.timer <= 0 && hitPortal) {
        const autoR = hitPortal.cloudWalk ? 18 : (hitPortal.requireFly ? 26 : 16);
        const pushingIn = hitPortal.cloudWalk ? moving : (ky < -0.08 || (moving && nearestD <= autoR - 3));
        if (nearestD <= autoR && pushingIn) {
          this.enterInterior(hitPortal.targetId, hitPortal);
        }
      }
    }

    _executePrompt() {
      const p = this.activePrompt || this._findActivePrompt();
      if (!p) return;
      if (p.kind === 'enter' && p.portal) {
        this.enterInterior(p.portal.targetId, p.portal);
      } else if (p.kind === 'exit') {
        this.exitInterior();
      } else if (p.kind === 'interactable' && p.target) {
        this._triggerInteractable(p.target);
      } else if (p.kind === 'ext_special' && p.target) {
        this._triggerExteriorSpecial(p.target);
      }
    }

    toggleGait() {
      this.player.trotMode = !this.player.trotMode;
      this._syncHUD();
    }

    toggleHeadTurn() {
      this.player.triggerHeadTurn();
      this._syncHUD();
    }

    toggleMagic() {
      if (!this.player.hasHorn()) return;
      this.player.toggleMagic(this.fx);
      this._syncHUD();
    }

    setExpression(expr) {
      const next = EXPR_META[expr] ? expr : 'normal';
      this.player.expr = next;
      this.player.exprAnimTimer = 0;
      if (next === 'sleep') {
        const m = this.player.getMuzzleWorldPos();
        this.fx.addSleepZ(m.x, m.y, m.lookRight);
        this.player.sleepZTimer = 0.72;
        if (this.bgm) this.bgm.triggerSpecialTrack('sleepytime', '甜梦小憩 · 摇篮曲', { oneShot: true });
      }
      this._toggleExprPopover(false);
      this._syncHUD();
    }

    _toggleExprPopover(forceState) {
      const pop = document.getElementById('expr-popover');
      if (!pop) return;
      const open = forceState !== undefined ? !!forceState : !pop.classList.contains('open');
      if (open) this._toggleActionPopover(false);
      pop.classList.toggle('open', open);
      const btn = document.getElementById('act-expr');
      const ov = this.player.overlays || {};
      const anyOv = !!(ov.blush || ov.tears || ov.cry || ov.hearts || ov.sleepZzz);
      if (btn) btn.classList.toggle('active', open || (this.player.expr && this.player.expr !== 'normal') || anyOv);
    }

    _toggleActionPopover(forceState) {
      const pop = document.getElementById('action-popover');
      if (!pop) return;
      const open = forceState !== undefined ? !!forceState : !pop.classList.contains('open');
      if (open) this._toggleExprPopover(false);
      pop.classList.toggle('open', open);
      const btn = document.getElementById('act-emote');
      if (btn) btn.classList.toggle('active', open || !!this.player.activeAction);
    }

    triggerAction(actionId) {
      const played = this.player.playOfficialAction(actionId, this.fx);
      let targetSessionId = null;
      if (actionId === 'kiss') {
        const remotes = (this.multiplayer && this.multiplayer.getRemoteActors)
          ? this.multiplayer.getRemoteActors()
          : [];
        const candidates = remotes.concat(this.npcs);
        let nearest = null, bestD = 76;
        for (let i = 0; i < candidates.length; i++) {
          const n = candidates[i];
          const d = Math.hypot(n.x - this.player.x, n.y - this.player.y);
          if (d < bestD) { bestD = d; nearest = n; }
        }
        if (nearest) {
          this.player.facingRight = nearest.x > this.player.x;
          if (nearest.isRemotePlayer) {
            targetSessionId = nearest.remoteSessionId || null;
          } else {
            nearest.facingRight = this.player.x > nearest.x;
          }
          nearest.tempBlushTimer = 2.8;
          nearest.boopTimer = 1.2;
          this.fx.addHeart(nearest.x, nearest.y - 42, '#f15f9d');
        }
      }
      if (this.multiplayer) this.multiplayer.sendAction('emote', actionId, targetSessionId);
      this._toggleActionPopover(false);
      this._syncHUD();
      return played;
    }

    toggleOverlay(key) {
      if (!this.player.overlays) this.player.overlays = {};
      this.player.overlays[key] = !this.player.overlays[key];
      if (key === 'cry' && this.player.overlays.cry) this.player.overlays.tears = false;
      if (key === 'tears' && this.player.overlays.tears) this.player.overlays.cry = false;
      this._syncHUD();
    }

    triggerBoop() {
      this.player.triggerBoopAnim();
      const lookRight = this.player.headTurn ? !this.player.facingRight : this.player.facingRight;
      this.fx.addHeart(this.player.x + (lookRight ? 10 : -10), this.player.y - 38, '#ff5c93');

      const remotes = (this.multiplayer && this.multiplayer.getRemoteActors)
        ? this.multiplayer.getRemoteActors()
        : [];
      const candidates = remotes.concat(this.npcs);
      let nearest = null;
      let bestD = 76;
      for (let i = 0; i < candidates.length; i++) {
        const n = candidates[i];
        const d = Math.hypot(n.x - this.player.x, n.y - this.player.y);
        if (d < bestD) { bestD = d; nearest = n; }
      }
      let targetSessionId = null;
      if (nearest) {
        this.player.facingRight = nearest.x > this.player.x;
        this.fx.addHeart(nearest.x, nearest.y - 40, '#ff85b3');
        this.fx.addHeart((this.player.x + nearest.x) * 0.5, Math.min(this.player.y, nearest.y) - 46, '#ff4d88');
        if (nearest.isRemotePlayer) {
          targetSessionId = nearest.remoteSessionId || null;
          nearest.tempBlushTimer = 2.0;
        } else {
          nearest.facingRight = this.player.x > nearest.x;
          nearest.boopTimer = 1.1;
          if (nearest.hasHorn()) nearest.magicTimer = 3.2;
          nearest.aiState = 'idle';
          nearest.aiTarget = null;
          const line = typeof nearest.pickGreeting === 'function'
            ? nearest.pickGreeting()
            : nearest.greetings[Math.floor(Math.random() * nearest.greetings.length)];
          nearest.say(line, 5.2);
        }
      } else if (!this.world.isInterior) {
        // Apple-bucking! Booping right next to a Sweet Apple Acres apple tree shakes down a crisp apple!
        for (let i = 0; i < this.world.props.length; i++) {
          const pr = this.world.props[i];
          if (!pr.key || !pr.key.startsWith('tree_apple')) continue;
          if (Math.hypot(this.player.x - pr.x, this.player.y - pr.y) < 62) {
            this.fx.addSparkles(pr.x, pr.y - 36, '#ff5964', 10);
            this.fx.addSparkles(pr.x, pr.y - 24, '#ffe169', 6);
            this.setHeldItem('apple');
            this.player.say('砰！用力一踢，震落了一颗甜苹果园大红苹果！🍎', 3.4);
            break;
          }
        }
      }
      if (this.multiplayer) this.multiplayer.sendAction('boop', null, targetSessionId);
    }

    _bindEvents() {
      window.addEventListener('resize', () => this._resize());
      window.addEventListener('orientationchange', () => setTimeout(() => this._resize(), 90));
      window.addEventListener('focus', () => this._buildCharsDrawer());
      window.addEventListener('storage', () => this._buildCharsDrawer());

      const chatInput = document.getElementById('chat-input');
      if (!this.isTouchDevice) {
        if (chatInput) chatInput.placeholder = '按 Enter 输入气泡聊天...';
        for (const el of document.querySelectorAll('[data-desktop-hint]')) {
          el.title += ` (${el.dataset.desktopHint})`;
        }
        for (const el of document.querySelectorAll('[data-desktop-label]')) {
          el.textContent = el.dataset.desktopLabel;
        }
      }

      window.addEventListener('keydown', (e) => {
        if (this.auth && this.auth.isGateOpen()) return;
        const active = document.activeElement;
        const typing = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA');
        if ((e.key === 'Enter' || e.code === 'Space') &&
            active?.matches('button:focus-visible, summary:focus-visible, a[href]:focus-visible')) return;
        if (!typing && !e.ctrlKey && !e.altKey && !e.metaKey &&
            BOWLING_AIM_KEYS.includes(e.code) && this.bowling?.canThrow()) {
          e.preventDefault();
          if (!e.repeat) this.bowling.beginAim(e.code);
          return;
        }

        if (e.key === 'Enter') {
          if (typing && active === chatInput) {
            const msg = chatInput.value.trim();
            if (msg) {
              this.player.say(msg, 5.5);
              if (this.multiplayer) this.multiplayer.sendChat(msg);
              chatInput.value = '';
            }
            chatInput.blur();
            e.preventDefault();
          } else if (!typing && chatInput) {
            chatInput.focus();
            e.preventDefault();
          }
          return;
        }

        if (e.key === 'Escape') {
          this.bowling?.cancelAim();
          if (typing) active.blur();
          if (this.photoMode) this.togglePhotoMode(false);
          this._closeDrawers();
          this._toggleExprPopover(false);
          this._toggleActionPopover(false);
          return;
        }

        if (typing) return;

        if (e.code === 'Tab') {
          if (this.bowling?.canThrow()) return;
          e.preventDefault();
          if (!e.repeat) this.togglePhotoMode();
          return;
        }

        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
          e.preventDefault();
        }
        this.keys.add(e.code);

        if (e.repeat) return;

        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          this.toggleGait();
        } else if (e.code === 'Space') {
          this.player.triggerHop(this.fx);
          if (this.multiplayer) this.multiplayer.sendAction('hop');
        } else if (e.code === 'KeyC') {
          this.player.triggerSit(this.world);
          this._syncHUD();
        } else if (e.code === 'KeyX') {
          this.player.triggerLie(this.world);
          this._syncHUD();
        } else if (e.code === 'KeyB') {
          this.triggerBoop();
        } else if (e.code === 'KeyH') {
          this.toggleHeadTurn();
        } else if (e.code === 'KeyG') {
          this.toggleFly();
        } else if (e.code === 'KeyF') {
          this.toggleMagic();
        } else if (e.code === 'KeyQ') {
          this.dropHeldItem();
        } else if (e.code === 'KeyR') {
          this._executePrompt();
        } else if (e.code === 'KeyK') {
          this.triggerAction('kiss');
        } else if (e.code === 'KeyV') {
          this._toggleActionPopover();
        } else if (e.code === 'KeyE') {
          this._toggleExprPopover();
        } else if (e.code === 'KeyT') {
          this.player.triggerEarFlick();
          if (this.multiplayer) this.multiplayer.sendAction('ear_flick');
        } else if (e.code === 'KeyY') {
          const earCycle = { up: 'half', half: 'down', down: 'up' };
          this.player.setEarState(earCycle[this.player.earState] || 'half');
          this._syncHUD();
        } else if (e.code === 'Equal' || e.code === 'NumpadAdd') {
          this.stepZoom(1);
        } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
          this.stepZoom(-1);
        } else if (e.code === 'KeyM') {
          this._toggleDrawer('drawer-landmarks');
        } else if (e.code === 'KeyN') {
          if (this.bgm) this.bgm.toggleEnabled();
        }
      });

      const joyEl = document.getElementById('touch-joystick');
      const knobEl = document.getElementById('touch-stick-knob');
      const activeTouchPids = new Set();
      const touchJoy = { pid: null, startX: 0, startY: 0, centerX: 0, centerY: 0, dragged: false, multi: false };
      const resetFloatingJoy = () => {
        touchJoy.pid = null;
        touchJoy.dragged = false;
        this.joyVec.x = 0;
        this.joyVec.y = 0;
        if (joyEl) joyEl.classList.remove('visible', 'active');
        if (knobEl) knobEl.style.transform = 'translate3d(0, 0, 0)';
      };

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
        if (BOWLING_AIM_KEYS.includes(e.code) && this.bowling?.releaseAim(e.code)) e.preventDefault();
      });
      document.addEventListener('visibilitychange', () => this.bowling?.onVisibilityChange());
      window.addEventListener('blur', () => {
        this.bowling?.cancelAim();
        this.keys.clear();
        activeTouchPids.clear();
        touchJoy.multi = false;
        resetFloatingJoy();
      });

      // Mouse wheel moves one zoom level at a time.
      this.canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (e.deltaY < 0) this.stepZoom(1);
        else if (e.deltaY > 0) this.stepZoom(-1);
      }, { passive: false });

      // Hover tracking (mouse) + Full-Screen Floating Virtual Joystick drag (touch) on main canvas
      this.canvas.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') {
          if (e.pointerId !== touchJoy.pid) return;
          if (this._pinching || activeTouchPids.size > 1 || touchJoy.multi) {
            resetFloatingJoy();
            return;
          }
          const dx0 = e.clientX - touchJoy.startX;
          const dy0 = e.clientY - touchJoy.startY;
          if (!touchJoy.dragged) {
            if (Math.hypot(dx0, dy0) <= 10) return;
            touchJoy.dragged = true;
            if (joyEl) {
              joyEl.classList.add('visible', 'active');
              const halfR = (joyEl.offsetWidth || 112) * 0.5;
              const pad = 8;
              const cx = Math.max(halfR + pad, Math.min(window.innerWidth - halfR - pad, touchJoy.startX));
              const cy = Math.max(halfR + pad, Math.min(window.innerHeight - halfR - pad, touchJoy.startY));
              touchJoy.centerX = cx;
              touchJoy.centerY = cy;
              joyEl.style.left = Math.round(cx - halfR) + 'px';
              joyEl.style.top = Math.round(cy - halfR) + 'px';
            } else {
              touchJoy.centerX = touchJoy.startX;
              touchJoy.centerY = touchJoy.startY;
            }
          }
          let dx = e.clientX - touchJoy.centerX;
          let dy = e.clientY - touchJoy.centerY;
          const dist = Math.hypot(dx, dy);
          const maxR = 34;
          if (dist > maxR) {
            dx = (dx / dist) * maxR;
            dy = (dy / dist) * maxR;
          }
          if (knobEl) {
            knobEl.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
          }
          const norm = dist / maxR;
          if (norm < 0.14) {
            this.joyVec.x = 0;
            this.joyVec.y = 0;
          } else {
            this.joyVec.x = dx / maxR;
            this.joyVec.y = dy / maxR;
            this.player.eyeLookTarget = null;
            if (this.player.posture !== 'stand') {
              this.player.setPostureAnimated('stand', 0, true);
              this._syncHUD();
            }
          }
          return;
        }
        const rect = this.canvas.getBoundingClientRect();
        this.pointerScreen = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      });
      this.canvas.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'touch') return;
        this.pointerScreen = null;
        this.hoveredActorId = null;
        this.canvas.style.cursor = '';
      });

      // Two-finger pinch steps from the zoom level where the gesture started.
      let pinchStartDist = 0;
      let pinchStartZoom = this.zoom;
      this.canvas.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length >= 2) {
          this._pinching = true;
          touchJoy.multi = true;
          resetFloatingJoy();
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          pinchStartDist = Math.hypot(dx, dy) || 1;
          pinchStartZoom = this.zoom;
        }
      }, { passive: true });
      this.canvas.addEventListener('touchmove', (e) => {
        if (this._pinching && e.touches && e.touches.length === 2) {
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const dist = Math.hypot(dx, dy);
          const ratio = dist / pinchStartDist;
          const delta = Math.round((ratio - 1) * 2.2);
          this.stepZoom(delta, pinchStartZoom);
        }
      }, { passive: true });
      this.canvas.addEventListener('touchend', (e) => {
        if (!e.touches || e.touches.length < 2) {
          if (this._pinching) {
            setTimeout(() => { this._pinching = false; }, 120);
          }
        }
      }, { passive: true });

      // Mouse Click (Eye Gaze & Close Interactions — NO Click-to-Walk!) + Touch Floating Joystick / Tap
      this.canvas.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') {
          activeTouchPids.add(e.pointerId);
          if (activeTouchPids.size > 1 || this._pinching) {
            touchJoy.multi = true;
            resetFloatingJoy();
            return;
          }
          touchJoy.pid = e.pointerId;
          touchJoy.startX = e.clientX;
          touchJoy.startY = e.clientY;
          touchJoy.centerX = e.clientX;
          touchJoy.centerY = e.clientY;
          touchJoy.dragged = false;
          touchJoy.multi = false;
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
          return;
        }
        if (this._pinching) return;
        if (e.button !== 0 && e.pointerType === 'mouse') return;

        const rect = this.canvas.getBoundingClientRect();
        const sxCss = e.clientX - rect.left;
        const syCss = e.clientY - rect.top;
        this.pointerScreen = { x: sxCss, y: syCss };
        this._handleCanvasTap(sxCss, syCss);
      });

      const handleTouchEnd = (e) => {
        if (e.pointerType !== 'touch') return;
        activeTouchPids.delete(e.pointerId);
        if (e.pointerId === touchJoy.pid) {
          const wasTap = (e.type === 'pointerup') && !touchJoy.dragged && !touchJoy.multi && !this._pinching;
          const clientX = e.clientX;
          const clientY = e.clientY;
          resetFloatingJoy();
          if (activeTouchPids.size === 0) touchJoy.multi = false;
          if (wasTap) {
            const rect = this.canvas.getBoundingClientRect();
            this._handleCanvasTap(clientX - rect.left, clientY - rect.top);
          }
        } else if (activeTouchPids.size === 0) {
          touchJoy.multi = false;
        }
      };
      this.canvas.addEventListener('pointerup', handleTouchEnd);
      this.canvas.addEventListener('pointercancel', handleTouchEnd);

      // Android App Back & Rotate Buttons
      const androidBackBtn = document.getElementById('btn-android-back');
      if (androidBackBtn) {
        androidBackBtn.addEventListener('click', () => {
          if (global.PonyChatAndroid && typeof global.PonyChatAndroid.close === 'function') {
            global.PonyChatAndroid.close();
          }
        });
      }
      const androidRotateBtn = document.getElementById('btn-android-rotate');
      if (androidRotateBtn) {
        androidRotateBtn.addEventListener('click', () => {
          if (global.PonyChatAndroid && typeof global.PonyChatAndroid.toggleOrientation === 'function') {
            global.PonyChatAndroid.toggleOrientation();
          }
        });
      }

      // Interactive Full-Map Minimap (Left-Click Quick-Jump, Right-Click / Shift+Click A* Auto-Walk)
      if (this.minimapCanvas) {
        const tooltip = document.createElement('div');
        tooltip.id = 'minimap-landmark';
        tooltip.setAttribute('role', 'tooltip');
        tooltip.hidden = true;
        this.minimapCanvas.parentElement.appendChild(tooltip);
        const minimapPoint = (e) => {
          const r = this.minimapCanvas.getBoundingClientRect();
          const u = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
          const v = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
          return { u, v };
        };
        this.minimapCanvas.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          const isRouteClick = e.pointerType === 'mouse' && (e.button === 2 || (e.button === 0 && e.shiftKey));
          if (!isRouteClick && e.button !== 0 && e.pointerType === 'mouse') return;
          const { u, v } = minimapPoint(e);
          const wx = u * this.world.w, wy = v * this.world.h;
          const zone = this.world.getZoneAt(wx, wy);
          if (isRouteClick && typeof this._navigateTo === 'function') {
            this.player.releaseSeat();
            this._navigateTo(wx, wy);
            if (this.player.clickTarget && zone && zone.name) {
              this.player.say(`自动寻路前往 ${zone.name}… 🧭`, 2.8);
            }
          } else {
            this.teleportTo(wx, wy, zone.name);
          }
        });
        this.minimapCanvas.addEventListener('pointermove', (e) => {
          if (e.pointerType === 'touch') return;
          const { u, v } = minimapPoint(e);
          const x = u * this.minimapCanvas.width, y = v * this.minimapCanvas.height;
          const stride = global.PonyvilleWorld.MINIMAP_STRIDE;
          let nearest = null, distance = 5;
          for (const lm of this.world.landmarks) {
            const offset = lm.m6 || lm.id === 'town_hall' ? 2 : 1.5;
            const dx = x - Math.round(lm.x / stride) - offset;
            const dy = y - Math.round(lm.y / stride) - offset;
            const d = Math.hypot(dx, dy);
            if (d < distance) {
              nearest = lm;
              distance = d;
            }
          }
          tooltip.hidden = !nearest;
          if (nearest && tooltip.textContent !== nearest.name) tooltip.textContent = nearest.name;
        });
        this.minimapCanvas.addEventListener('pointerleave', () => { tooltip.hidden = true; });
        this.minimapCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
      }

      // HUD Buttons
      const bindClick = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', fn);
      };
      bindClick('speed-pill', () => this.toggleGait());
      bindClick('held-item-pill', () => this.dropHeldItem());
      bindClick('btn-exit-interior', () => this.exitInterior());
      bindClick('interact-prompt', () => this._executePrompt());
      document.querySelectorAll('#season-bar .season-btn').forEach(btn => {
        btn.addEventListener('click', () => this.setSeason(btn.dataset.season));
      });
      bindClick('btn-bgm', () => this._toggleDrawer('drawer-bgm'));
      bindClick('btn-photo', () => this.togglePhotoMode());
      bindClick('photo-exit-pill', () => this.togglePhotoMode(false));
      bindClick('btn-more-tools', () => {
        const hudRight = document.getElementById('hud-top-right');
        const btnMore = document.getElementById('btn-more-tools');
        if (!hudRight || !btnMore) return;
        const expanded = hudRight.classList.toggle('tools-expanded');
        btnMore.classList.toggle('active', expanded);
        btnMore.setAttribute('aria-expanded', String(expanded));
      });
      bindClick('btn-zoom-in', () => this.stepZoom(1));
      bindClick('btn-zoom-out', () => this.stepZoom(-1));
      bindClick('btn-landmarks', () => this._toggleDrawer('drawer-landmarks'));
      bindClick('btn-chars', () => {
        this._buildCharsDrawer();
        this._toggleDrawer('drawer-chars');
      });
      bindClick('close-landmarks', () => this._closeDrawers());
      bindClick('close-chars', () => this._closeDrawers());
      bindClick('close-bgm', () => this._closeDrawers());
      bindClick('close-multiplayer', () => this._closeDrawers());
      bindClick('mp-status-pill', () => {
        if (typeof this._renderMultiplayerDrawer === 'function') this._renderMultiplayerDrawer();
        this._toggleDrawer('drawer-multiplayer');
      });
      bindClick('btn-mp-switch-account', () => {
        this._closeDrawers();
        if (this.auth) this.auth.openGate(true);
      });
      bindClick('btn-mp-save-now', () => {
        if (this.auth && this.auth.isAccount()) {
          this.auth.saveProfileNow();
          this.player.say('已手动同步当前角色与位置到 PonyChat 账号 ☁️', 2.6);
        }
      });

      // Bottom-center action bar buttons
      bindClick('act-gait', () => this.toggleGait());
      bindClick('act-sit', () => { this.player.triggerSit(this.world); this._syncHUD(); });
      bindClick('act-lie', () => { this.player.triggerLie(this.world); this._syncHUD(); });
      bindClick('act-hop', () => {
        this.player.triggerHop(this.fx);
        if (this.multiplayer) this.multiplayer.sendAction('hop');
      });
      bindClick('act-fly', () => this.toggleFly());
      bindClick('act-boop', () => this.triggerBoop());
      bindClick('act-emote', (e) => {
        e.stopPropagation();
        this._toggleActionPopover();
      });
      document.querySelectorAll('.emote-opt').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.triggerAction(btn.dataset.action);
        });
      });
      document.querySelectorAll('.ov-opt').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleOverlay(btn.dataset.overlay);
        });
      });
      document.querySelectorAll('.ear-opt').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.player.setEarState(btn.dataset.ear);
          this._syncHUD();
        });
      });
      document.querySelectorAll('.ear-flick-opt').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.player.triggerEarFlick();
          if (this.multiplayer) this.multiplayer.sendAction('ear_flick');
        });
      });
      bindClick('act-headturn', () => this.toggleHeadTurn());
      bindClick('act-magic', () => this.toggleMagic());
      bindClick('act-expr', (e) => {
        e.stopPropagation();
        this._toggleExprPopover();
      });
      document.querySelectorAll('.expr-opt[data-expr]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.setExpression(btn.dataset.expr || 'normal');
        });
      });
      bindClick('btn-chat-send', () => {
        if (!chatInput) return;
        const msg = chatInput.value.trim();
        if (msg) {
          this.player.say(msg, 5.5);
          if (this.multiplayer) this.multiplayer.sendChat(msg);
          chatInput.value = '';
        }
        chatInput.blur();
      });

      // Character drawer filter tabs
      document.querySelectorAll('.char-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          this.charFilter = btn.dataset.filter || 'all';
          document.querySelectorAll('.char-tab').forEach(x => x.classList.toggle('active', x === btn));
          this._buildCharsDrawer();
        });
      });
    }

    _toggleDrawer(id) {
      const drawers = ['drawer-landmarks', 'drawer-chars', 'drawer-bgm', 'drawer-multiplayer'];
      drawers.forEach(dId => {
        const el = document.getElementById(dId);
        if (!el) return;
        if (dId === id) el.classList.toggle('open');
        else el.classList.remove('open');
      });
    }

    _closeDrawers() {
      ['drawer-landmarks', 'drawer-chars', 'drawer-bgm', 'drawer-multiplayer'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.remove('open');
      });
    }

    _syncBgmScene(immediate) {
      if (!this.bgm || !this.world || !this.player) return;
      const zone = this.world.getZoneAt ? this.world.getZoneAt(this.player.x, this.player.y) : { id: 'ponyville', name: '小马谷' };
      this.bgm.updateScene({
        isInterior: !!this.world.isInterior,
        interiorId: this.activeInteriorId || null,
        zoneId: zone.id || 'ponyville',
        zoneName: zone.name || '',
        timeIdx: this.worldClock ? this.worldClock.bgmTimeIdx : (this.timeIdx || 0),
        season: this.season || 'summer',
        flying: !!this.player.flying,
        x: this.player.x,
        y: this.player.y
      }, !!immediate);
    }

    _initBgmUI() {
      if (!this.bgm || !global.PonyvilleBGM) return;
      const toggleBtn   = document.getElementById('bgm-toggle-btn');
      const muteIco     = document.getElementById('bgm-mute-ico');
      const volSlider   = document.getElementById('bgm-volume');
      const prevBtn     = document.getElementById('bgm-prev-btn');
      const nextBtn     = document.getElementById('bgm-next-btn');
      const modeAuto    = document.getElementById('bgm-mode-auto');
      const modeMan     = document.getElementById('bgm-mode-manual');
      const styleHybrid = document.getElementById('bgm-style-hybrid');
      const stylePT     = document.getElementById('bgm-style-ponytown');
      const styleSim    = document.getElementById('bgm-style-sim');
      const orderBtn    = document.getElementById('bgm-order-btn');
      const nowCard     = document.querySelector('#drawer-bgm .bgm-now');

      if (toggleBtn) toggleBtn.addEventListener('click', () => this.bgm.toggleEnabled());
      if (muteIco) muteIco.addEventListener('click', () => this.bgm.toggleEnabled());
      if (nowCard) {
        nowCard.addEventListener('click', () => {
          const st = this.bgm.getState();
          if (st.status === 'error') this.bgm.retryCurrent();
          else if (!st.enabled) this.bgm.setEnabled(true);
          else if (st.status === 'waiting') this.bgm._resumeOrStart();
        });
      }
      if (volSlider) {
        volSlider.addEventListener('input', () => {
          this.bgm.setVolume(Number(volSlider.value) / 100);
        });
      }
      if (prevBtn) prevBtn.addEventListener('click', () => this.bgm.stepTrack(-1));
      if (nextBtn) nextBtn.addEventListener('click', () => this.bgm.stepTrack(1));
      if (modeAuto) modeAuto.addEventListener('click', () => this.bgm.setMode('auto'));
      if (modeMan) {
        modeMan.addEventListener('click', () => {
          const cur = this.bgm.currentTrackId || global.PonyvilleBGM.TRACKS[0].id;
          this.bgm.playManualTrack(cur);
        });
      }
      if (styleHybrid) styleHybrid.addEventListener('click', () => this.bgm.setStyle('hybrid'));
      if (stylePT) stylePT.addEventListener('click', () => this.bgm.setStyle('ponytown'));
      if (styleSim) styleSim.addEventListener('click', () => this.bgm.setStyle('sim'));
      if (orderBtn) orderBtn.addEventListener('click', () => this.bgm.togglePlayOrder());
      document.querySelectorAll('.bgm-cat-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          this.bgmCat = btn.dataset.cat || 'all';
          document.querySelectorAll('.bgm-cat-tab').forEach(x => x.classList.toggle('active', x === btn));
          this._renderBgmTrackList();
        });
      });

      this.bgm.onChange((st) => this._syncBgmUI(st));
      this._renderBgmTrackList();
      this._syncBgmUI(this.bgm.getState());
    }

    _renderBgmTrackList() {
      const box = document.getElementById('bgm-track-list');
      if (!box || !global.PonyvilleBGM) return;
      const tracks = global.PonyvilleBGM.TRACKS;
      const fmt = global.PonyvilleBGM.formatDur;
      const curId = this.bgm ? this.bgm.currentTrackId : null;
      const cat = this.bgmCat || 'all';
      box.innerHTML = '';

      for (let i = 0; i < tracks.length; i++) {
        const tr = tracks[i];
        if (cat === 'src:ponytown' && tr.source !== 'ponytown') continue;
        else if (cat === 'src:sim' && tr.source !== 'sim') continue;
        else if (cat !== 'all' && !cat.startsWith('src:') && tr.cat !== cat) continue;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'bgm-track-item' + (tr.id === curId ? ' active' : '');
        btn.dataset.trackId = tr.id;
        const badgeCls = tr.source === 'ponytown' ? 'pt' : 'sim';
        const badgeLbl = tr.source === 'ponytown' ? 'PT' : 'SIM';
        btn.innerHTML = `
          <span class="bgm-tr-info">
            <span class="bgm-tr-zh"><span class="bgm-src-badge ${badgeCls}">${badgeLbl}</span><span class="bgm-tr-name">${tr.id === curId ? '▶ ' : ''}${tr.zh} · ${tr.scene}</span></span>
            <span class="bgm-tr-en">${tr.title}</span>
          </span>
          <span class="bgm-tr-dur">${fmt(tr.dur)}</span>
        `;
        btn.addEventListener('click', () => {
          if (this.bgm) this.bgm.playManualTrack(tr.id);
        });
        box.appendChild(btn);
      }
    }

    _syncBgmUI(st) {
      if (!st) return;
      const hudBtn      = document.getElementById('btn-bgm');
      const toggleBtn   = document.getElementById('bgm-toggle-btn');
      const muteIco     = document.getElementById('bgm-mute-ico');
      const volSlider   = document.getElementById('bgm-volume');
      const volLabel    = document.getElementById('bgm-volume-label');
      const eqEl        = document.getElementById('bgm-eq');
      const titleEl     = document.getElementById('bgm-now-title');
      const subEl       = document.getElementById('bgm-now-sub');
      const modeAuto    = document.getElementById('bgm-mode-auto');
      const modeMan     = document.getElementById('bgm-mode-manual');
      const styleHybrid = document.getElementById('bgm-style-hybrid');
      const stylePT     = document.getElementById('bgm-style-ponytown');
      const styleSim    = document.getElementById('bgm-style-sim');
      const prevBtn     = document.getElementById('bgm-prev-btn');
      const nextBtn     = document.getElementById('bgm-next-btn');
      const orderBtn    = document.getElementById('bgm-order-btn');
      const poolWrap    = document.getElementById('bgm-scene-pool');
      const poolLabel   = document.getElementById('bgm-pool-label');
      const poolChips   = document.getElementById('bgm-pool-chips');
      const nowCard     = document.querySelector('#drawer-bgm .bgm-now');

      if (nowCard) {
        const clickable = st.status === 'error' || st.status === 'waiting' || !st.enabled;
        nowCard.classList.toggle('is-clickable', clickable);
        nowCard.classList.toggle('is-error', st.status === 'error');
        nowCard.title = st.status === 'error' ? '点击立即重试加载音频' : (st.status === 'waiting' ? '点击开始播放背景音乐' : '');
      }

      const pct = Math.round((st.volume || 0) * 100);
      if (volSlider) volSlider.value = String(pct);
      if (volLabel) volLabel.textContent = `${pct}%`;

      const isPlaying = st.enabled && st.status === 'playing';
      const ico = (name) => (global.PonyChatIcons ? global.PonyChatIcons.svg(name) : '');
      if (hudBtn) {
        hudBtn.classList.toggle('bgm-playing', isPlaying);
        hudBtn.classList.toggle('bgm-muted', !st.enabled);
        hudBtn.innerHTML = !st.enabled
          ? `${ico('volume-off')}<span>音乐关</span>`
          : (st.status === 'loading' ? `${ico('music')}<span>加载中</span>` : (st.status === 'waiting' ? `${ico('music')}<span>音乐</span>` : `${ico('music')}<span>音乐开</span>`));
      }
      if (toggleBtn) {
        toggleBtn.classList.toggle('off', !st.enabled);
        toggleBtn.innerHTML = st.enabled
          ? `${ico('volume-on')}<span>音乐已开启（点击静音）</span>`
          : `${ico('volume-off')}<span>音乐已关闭（点击开启）</span>`;
      }
      if (muteIco) {
        muteIco.innerHTML = (!st.enabled || pct === 0) ? ico('volume-off') : ico('volume-on');
      }
      if (eqEl) eqEl.classList.toggle('playing', isPlaying);

      const playlist = Array.isArray(st.playlist) ? st.playlist : [];
      const orderLabel = st.playOrder === 'sequence' ? '顺序轮播' : '随机轮播';
      if (prevBtn) prevBtn.title = st.mode === 'auto' && playlist.length > 1 ? '上一首（本场景歌单）' : '上一首（全部曲库）';
      if (nextBtn) nextBtn.title = st.mode === 'auto' && playlist.length > 1 ? '下一首（本场景歌单）' : '下一首（全部曲库）';
      if (orderBtn) {
        orderBtn.textContent = st.playOrder === 'sequence' ? '🔁 顺序轮播' : '🔀 随机轮播';
      }

      const srcTag = st.track ? (st.track.source === 'ponytown' ? '[PT古典] ' : '[SIM] ') : '';
      if (titleEl) {
        if (st.track) {
          titleEl.textContent = `${srcTag}${st.track.zh} · ${st.track.title}`;
        } else {
          titleEl.textContent = '小马谷原声音乐';
        }
      }
      const styleTag = st.style === 'ponytown' ? '🎻古典' : (st.style === 'sim' ? '🎸SIM' : '✨混搭');
      const poolPos = (st.mode === 'auto' && playlist.length > 1 && st.playlistIndex >= 0)
        ? ` · ${orderLabel} ${st.playlistIndex + 1}/${playlist.length}`
        : '';
      if (subEl) {
        if (!st.enabled) {
          subEl.textContent = '已静音 · 打开开关或拖动音量条即可恢复播放';
        } else if (st.status === 'error') {
          subEl.textContent = `⚠️ ${st.lastError || '在线加载失败，请检查网络'}`;
        } else if (st.status === 'waiting') {
          subEl.textContent = `点击地图或点此播放 · ${styleTag}${poolPos} · ${st.reason || '随场景自动切歌'}`;
        } else if (st.status === 'loading') {
          subEl.textContent = `在线缓冲 128k Opus… · ${st.reason || ''}`;
        } else {
          const modeTag = st.mode === 'manual' ? '🎧 单曲锁定' : `🗺️ ${styleTag}${poolPos}`;
          subEl.textContent = `${modeTag} · ${st.reason || ''}`;
        }
      }
      if (modeAuto) modeAuto.classList.toggle('active', st.mode === 'auto');
      if (modeMan) modeMan.classList.toggle('active', st.mode === 'manual');
      if (styleHybrid) styleHybrid.classList.toggle('active', st.style === 'hybrid');
      if (stylePT) stylePT.classList.toggle('active', st.style === 'ponytown');
      if (styleSim) styleSim.classList.toggle('active', st.style === 'sim');

      if (poolWrap && poolChips) {
        poolWrap.style.display = playlist.length ? '' : 'none';
        if (poolLabel) {
          poolLabel.textContent = st.mode === 'manual'
            ? `本场景歌单 (${playlist.length} 首 · 点选恢复轮播)`
            : `本场景歌单 (${playlist.length} 首)`;
        }
        const renderKey = `${playlist.map(t => t.id).join(',')}|${st.trackId || ''}|${st.mode}`;
        if (this._lastPoolRenderKey !== renderKey) {
          this._lastPoolRenderKey = renderKey;
          poolChips.innerHTML = '';
          for (const tr of playlist) {
            const chip = document.createElement('button');
            chip.type = 'button';
            const isActive = st.mode === 'auto' && tr.id === st.trackId;
            chip.className = 'bgm-pool-chip' + (isActive ? ' active' : '');
            chip.title = `${tr.title} (${tr.source === 'ponytown' ? 'Pony Town 古典' : 'SIM 原声'})`;
            const dotCls = tr.source === 'ponytown' ? 'pt' : 'sim';
            chip.innerHTML = `<span class="bgm-pool-dot ${dotCls}"></span><span>${isActive ? '▶ ' : ''}${tr.zh}</span>`;
            chip.addEventListener('click', () => {
              if (this.bgm) this.bgm.playSceneTrack(tr.id);
            });
            poolChips.appendChild(chip);
          }
        }
      }

      const box = document.getElementById('bgm-track-list');
      if (box) {
        const items = box.querySelectorAll('.bgm-track-item');
        items.forEach(item => {
          const active = item.dataset.trackId === st.trackId;
          item.classList.toggle('active', active);
          const nameEl = item.querySelector('.bgm-tr-name');
          if (nameEl) {
            const raw = nameEl.textContent.replace(/^▶\s*/, '');
            nameEl.textContent = active ? `▶ ${raw}` : raw;
          }
        });
      }
    }

    _buildLandmarksDrawer() {
      const m6Box = document.getElementById('landmarks-m6');
      const townBox = document.getElementById('landmarks-town');
      if (!m6Box || !townBox) return;
      m6Box.innerHTML = '';
      townBox.innerHTML = '';

      const landmarkInteriorMap = {
        golden_oak: 'golden_oak',
        sugarcube: 'sugarcube',
        carousel: 'carousel',
        saa_barn: 'saa_farmhouse',
        saa_barn_hall: 'saa_barn',
        fluttershy_cottage: 'fluttershy_cottage',
        cloudominium: 'cloudominium'
      };

      for (const lm of this.exteriorWorld.landmarks) {
        const row = document.createElement('div');
        row.className = 'lm-item';
        row.style.setProperty('--lm-accent', lm.color || '#ffd452');
        const mappedId = landmarkInteriorMap[lm.id] || lm.id;
        const intId = (global.PonyvilleInteriors && global.PonyvilleInteriors.getInteriorMeta(mappedId)) ? mappedId : null;
        const ico = (name) => (global.PonyChatIcons ? global.PonyChatIcons.svg(name) : '');
        row.innerHTML = `
          <span class="lm-ico">${ico(lm.m6 ? 'home' : 'map-pin')}</span>
          <span class="lm-info">
            <span class="lm-title">${lm.name}</span>
            <span class="lm-sub">${lm.sub}</span>
          </span>
          <span class="lm-actions">
            ${intId ? `<button type="button" class="lm-enter" title="直接进入室内参观">${ico('door')} 进屋</button>` : ''}
            <button type="button" class="lm-go" title="传送到户外门口">传送</button>
          </span>
        `;
        row.addEventListener('click', (e) => {
          if (e.target && e.target.closest('.lm-enter')) return;
          this.teleportTo(lm.x, lm.y, lm.name, true);
          if (window.innerWidth < 900) this._closeDrawers();
        });
        const enterBtn = row.querySelector('.lm-enter');
        if (enterBtn && intId) {
          enterBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.enterInterior(intId, null);
          });
        }
        if (lm.m6) m6Box.appendChild(row);
        else townBox.appendChild(row);
      }
    }

    _buildCharsDrawer() {
      const listEl = document.getElementById('chars-grid');
      if (!listEl || !global.CertifiedPonies) return;
      listEl.innerHTML = '';

      const customList = global.CertifiedPonies.CustomStore.list();
      const roster = global.CertifiedPonies.ROSTER;
      const residents = (global.PonyvilleResidents && global.PonyvilleResidents.RESIDENTS) || [];

      let items = [];
      if (this.charFilter === 'custom') {
        items = customList;
      } else if (this.charFilter === 'residents') {
        items = residents;
      } else if (this.charFilter === '1' || this.charFilter === '2' || this.charFilter === '3') {
        const g = Number(this.charFilter);
        items = roster.filter(c => c.group === g);
      } else {
        items = [...customList, ...roster];
      }

      // Update OC & Resident tab badge counts
      const ocCountEl = document.getElementById('oc-tab-count');
      if (ocCountEl) ocCountEl.textContent = String(customList.length);
      const resCountEl = document.getElementById('res-tab-count');
      if (resCountEl) resCountEl.textContent = String(residents.length);

      if (!items.length) {
        listEl.innerHTML = '<div class="empty-tip">还没有保存原创小马哦～点击上方「🎨 去捏一只新小马」创作你的专属 OC 吧！</div>';
        return;
      }

      for (const entry of items) {
        const card = document.createElement('button');
        const isCurrent = this.activeChar && this.activeChar.id === entry.id;
        card.className = 'char-card' + (isCurrent ? ' active' : '') + (entry.isCustom ? ' is-oc' : '');

        const thumb = document.createElement('canvas');
        thumb.width = 64;
        thumb.height = 64;
        thumb.className = 'char-thumb';
        const tctx = thumb.getContext('2d');
        tctx.imageSmoothingEnabled = false;
        const bank = new global.PonyTownExact.PonyTownExactBank(entry.config);
        const frame = bank.getFrame('idle', 0, 'open', 0, false, true, 0, { magicOn: false, earState: (entry.config && entry.config.earState) || 'up' });
        tctx.drawImage(frame, 0, 0);

        const label = document.createElement('div');
        label.className = 'char-meta';
        const subText = entry.homeLabel ? `🏠 ${entry.homeLabel}` : (entry.enName || 'Custom OC');
        label.innerHTML = `
          <div class="char-zh">${entry.isCustom ? '⭐ ' : (entry.canon ? '✨ ' : '')}${entry.zhName || '原创小马'}</div>
          <div class="char-en">${subText}</div>
        `;

        card.appendChild(thumb);
        card.appendChild(label);
        card.addEventListener('click', () => {
          this.switchCharacter(entry);
          if (window.innerWidth < 900) this._closeDrawers();
        });
        listEl.appendChild(card);
      }
    }

    _syncClockPill() {
      const pill = document.getElementById('world-clock-pill');
      if (!pill) return;
      const ico = (name) => (global.PonyChatIcons ? global.PonyChatIcons.svg(name) : '');
      const clk = this.worldClock;
      const phase = clk ? clk.phase : (this.timeIdx === 2 ? 'night' : (this.timeIdx === 1 ? 'dusk' : 'day'));
      const label = clk ? clk.label : (TIME_MODES[this.timeIdx] ? TIME_MODES[this.timeIdx].label : '晴昼');
      const iconName = clk ? clk.iconName : (this.timeIdx === 0 ? 'sun' : (this.timeIdx === 1 ? 'sunset' : 'moon'));
      const clockTxt = clk && clk.gameTimeText ? ` ${clk.gameTimeText}` : '';
      pill.innerHTML = `${ico(iconName)}<span>${label}${clockTxt}</span>`;
      pill.classList.remove('phase-dawn', 'phase-day', 'phase-dusk', 'phase-night');
      pill.classList.add(`phase-${phase}`);
      if (clk) {
        const rem = Math.max(0, Math.ceil(clk.phaseRemainingSec || 0));
        const rm = Math.floor(rem / 60);
        const rs = rem % 60;
        const remStr = rm > 0 ? `${rm}分${rs < 10 ? '0' : ''}${rs}秒` : `${rs}秒`;
        pill.title = `小马谷实时昼夜（每 30 分钟轮回）· 距${clk.nextPhaseLabel} ${remStr}`;
      }
    }

    _syncHUD() {
      const zLbl = document.getElementById('zoom-label');
      if (zLbl) zLbl.textContent = this.zoom + 'x';

      const curSeason = this.season || 'summer';
      document.querySelectorAll('#season-bar .season-btn').forEach(btn => {
        const active = btn.dataset.season === curSeason;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });

      const ico = (name) => (global.PonyChatIcons ? global.PonyChatIcons.svg(name) : '');
      this._syncClockPill();

      const speedPill = document.getElementById('speed-pill');
      if (speedPill) {
        const gaitText = this.player.trotMode ? '小跑 90px/s' : '漫步 45px/s';
        const gaitIco = this.player.trotMode ? ico('bolt') : ico('footprints');
        speedPill.innerHTML = `${gaitIco}<span>${this.isTouchDevice ? gaitText : `${gaitText} (Shift)`}</span>`;
        speedPill.classList.toggle('trot', this.player.trotMode);
      }

      const actGait = document.getElementById('act-gait');
      if (actGait) {
        actGait.classList.toggle('active', !this.player.trotMode);
        global.PonyvilleLife.setActionIcon(actGait, this.player.trotMode ? 'trot' : 'gait');
        const sub = actGait.querySelector('.act-lbl');
        if (sub) sub.textContent = this.player.trotMode ? '小跑' : '漫步';
      }
      const actSit = document.getElementById('act-sit');
      if (actSit) actSit.classList.toggle('active', this.player.posture === 'sit');
      const actLie = document.getElementById('act-lie');
      if (actLie) actLie.classList.toggle('active', this.player.posture === 'lie');
      const actFly = document.getElementById('act-fly');
      if (actFly) {
        const canFly = this.player.canFly() && (!this.world.isInterior || !!this.world.allowFly);
        actFly.style.display = canFly ? '' : 'none';
        actFly.classList.toggle('active', !!(canFly && this.player.flying));
      }
      const actHeadTurn = document.getElementById('act-headturn');
      if (actHeadTurn) actHeadTurn.classList.toggle('active', !!this.player.headTurn);
      const actMagic = document.getElementById('act-magic');
      if (actMagic) {
        const canMagic = this.player.hasHorn();
        actMagic.style.display = canMagic ? '' : 'none';
        actMagic.classList.toggle('active', !!(canMagic && this.player.magicActive));
      }
      const actExpr = document.getElementById('act-expr');
      if (actExpr) {
        const em = EXPR_META[this.player.expr] || EXPR_META.normal;
        const lbl = actExpr.querySelector('.act-lbl');
        global.PonyvilleLife.setActionIcon(actExpr, 'expr', this.player.expr || 'normal');
        if (lbl) lbl.textContent = em.label;
        const pop = document.getElementById('expr-popover');
        const isOpen = !!(pop && pop.classList.contains('open'));
        const ov = this.player.overlays || {};
        const anyOv = !!(ov.blush || ov.tears || ov.cry || ov.hearts || ov.sleepZzz);
        actExpr.classList.toggle('active', isOpen || (this.player.expr && this.player.expr !== 'normal') || anyOv);
      }
      document.querySelectorAll('.expr-opt[data-expr]').forEach(btn => {
        btn.classList.toggle('active', (btn.dataset.expr || 'normal') === (this.player.expr || 'normal'));
      });
      document.querySelectorAll('.ov-opt').forEach(btn => {
        const k = btn.dataset.overlay;
        btn.classList.toggle('active', !!(this.player.overlays && this.player.overlays[k]));
      });
      document.querySelectorAll('.ear-opt').forEach(btn => {
        const curEar = (this.player.earState === 'down' || this.player.earState === 'half') ? this.player.earState : 'up';
        btn.classList.toggle('active', btn.dataset.ear === curEar);
      });
      const actEmote = document.getElementById('act-emote');
      if (actEmote) {
        const apop = document.getElementById('action-popover');
        actEmote.classList.toggle('active', !!(apop && apop.classList.contains('open')) || !!this.player.activeAction);
      }
      document.querySelectorAll('.emote-opt').forEach(btn => {
        const a = this.player.activeAction && this.player.activeAction.pose;
        const da = btn.dataset.action;
        btn.classList.toggle('active', !!(a && (a === da || a.startsWith(da + '_'))));
      });

      const charBadge = document.getElementById('active-char-pill');
      if (charBadge) charBadge.innerHTML = `${ico('user')}<span>${this.player.name}</span>`;

      const btnPhoto = document.getElementById('btn-photo');
      if (btnPhoto) btnPhoto.classList.toggle('active', !!this.photoMode);
      const exitPill = document.getElementById('photo-exit-pill');
      if (exitPill) exitPill.hidden = !this.photoMode;
      this._syncHeldItemPill();
    }
  }

  return PonyvilleControls;
})(window);
