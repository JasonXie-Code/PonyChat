(function (global) {
  'use strict';

  const STATE_SYNC_INTERVAL = 0.08; // ~12.5 Hz while moving
  const STATE_KEEPALIVE_INTERVAL = 3.0;
  const HEARTBEAT_INTERVAL = 20.0;
  const RECONNECT_DELAYS = [1500, 3000, 5000, 8000];

  class PonyvilleMultiplayerClient {
    constructor(app, options) {
      this.app = app;
      this.options = options || {};
      this.ws = null;
      this.session = null;
      this.selfId = null;
      this.connected = false;
      this.onlineCount = 0;
      this.roomCount = 0;
      this.remotePlayers = new Map(); // sessionId -> PonyActor

      this._shouldReconnect = false;
      this._reconnectAttempt = 0;
      this._reconnectTimer = null;
      this._stateTimer = 0;
      this._keepaliveTimer = 0;
      this._heartbeatTimer = 0;
      this._lastSig = '';
      this._statusText = '未连接';
      this._blockedReason = null;
      this._entryBlockedNotified = false;
    }

    getRemoteActors() {
      return Array.from(this.remotePlayers.values());
    }

    getCurrentRoomId() {
      return this.app && this.app.activeInteriorId
        ? `interior:${this.app.activeInteriorId}`
        : 'ponyville';
    }

    connect(session, wsUrl) {
      this.disconnect(false);
      this.session = session;
      this.wsUrl = wsUrl || (global.PonyvilleAuth && global.PonyvilleAuth.resolveWsUrl());
      this._shouldReconnect = true;
      this._reconnectAttempt = 0;
      this._blockedReason = null;
      this._entryBlockedNotified = false;
      this._openSocket();
    }

    disconnect(clearSession) {
      this._shouldReconnect = false;
      if (this._reconnectTimer) {
        clearTimeout(this._reconnectTimer);
        this._reconnectTimer = null;
      }
      if (this.ws) {
        try {
          this.ws.onopen = null;
          this.ws.onmessage = null;
          this.ws.onerror = null;
          this.ws.onclose = null;
          this.ws.close(1000, 'Client disconnect');
        } catch (e) {}
        this.ws = null;
      }
      this.connected = false;
      this.selfId = null;
      this.remotePlayers.clear();
      this.onlineCount = 0;
      this.roomCount = 0;
      if (clearSession) this.session = null;
      this._setStatus('离线');
      this._notifyUI();
    }

    _setStatus(text) {
      this._statusText = text;
    }

    _openSocket() {
      if (!this.session || !this.wsUrl) return;
      this._setStatus('连接中...');
      this._notifyUI();

      let ws;
      try {
        ws = new WebSocket(this.wsUrl);
      } catch (e) {
        this._scheduleReconnect();
        return;
      }
      this.ws = ws;

      ws.onopen = () => {
        if (this.ws !== ws) return;
        const hello = {
          type: 'hello',
          mode: this.session.mode || 'guest',
          token: this.session.mode === 'account' ? (this.session.token || '') : '',
          guestName: this.session.mode === 'guest' ? (this.session.displayName || '') : '',
          room: this.getCurrentRoomId(),
          player: this._buildFullPlayerPayload(),
        };
        this._send(hello);
      };

      ws.onmessage = (evt) => {
        if (this.ws !== ws) return;
        if (evt.data === 'pong' || evt.data === 'ping') {
          if (evt.data === 'ping') this._sendRaw('pong');
          return;
        }
        let msg;
        try {
          msg = JSON.parse(evt.data);
        } catch (e) {
          return;
        }
        if (msg && typeof msg === 'object') {
          this._handleMessage(msg);
        }
      };

      ws.onerror = () => {
        // onclose will handle cleanup and reconnect
      };

      ws.onclose = (evt) => {
        if (this.ws !== ws) return;
        this.ws = null;
        this.connected = false;
        this.remotePlayers.clear();
        if (evt && (evt.code === 4001 || evt.code === 4002 || evt.code === 4003)) {
          this._shouldReconnect = false;
          if (evt.code === 4003) {
            const reason = this._blockedReason || '该账号已达到同时在线上限（最多允许 4 开），无法继续进入小马谷';
            this._setStatus('多开已达上限 (4/4)');
            this._notifyUI();
            if (!this._entryBlockedNotified) {
              this._entryBlockedNotified = true;
              if (typeof this.options.onEntryBlocked === 'function') {
                this.options.onEntryBlocked(reason);
              }
            }
            return;
          }
          this._setStatus(evt.code === 4002 ? '已在别处登录' : '鉴权失效');
          this._notifyUI();
          return;
        }
        this._setStatus('重连中...');
        this._notifyUI();
        if (this._shouldReconnect) {
          this._scheduleReconnect();
        }
      };
    }

    _scheduleReconnect() {
      if (!this._shouldReconnect || this._reconnectTimer) return;
      const delay = RECONNECT_DELAYS[Math.min(this._reconnectAttempt, RECONNECT_DELAYS.length - 1)];
      this._reconnectAttempt++;
      this._reconnectTimer = setTimeout(() => {
        this._reconnectTimer = null;
        if (this._shouldReconnect) this._openSocket();
      }, delay);
    }

    _send(obj) {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
      try {
        this.ws.send(JSON.stringify(obj));
        return true;
      } catch (e) {
        return false;
      }
    }

    _sendRaw(text) {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
      try {
        this.ws.send(text);
        return true;
      } catch (e) {
        return false;
      }
    }

    _buildStatePayload() {
      const p = this.app && this.app.player;
      if (!p) return {};
      return {
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        z: Math.round((p.z || 0) * 10) / 10,
        vx: Math.round((p.vx || 0) * 10) / 10,
        vy: Math.round((p.vy || 0) * 10) / 10,
        facingRight: !!p.facingRight,
        headTurn: !!p.headTurn,
        posture: p.posture || 'stand',
        flying: !!p.flying,
        trotMode: !!p.trotMode,
        expr: p.expr || 'normal',
        overlays: Object.assign({}, p.overlays || {}),
        earState: p.earState || 'up',
        heldItem: p.heldItem || null,
        magicActive: !!p.magicActive,
      };
    }

    _buildFullPlayerPayload() {
      const p = this.app && this.app.player;
      const st = this._buildStatePayload();
      st.charId = (p && p.charId) || 'twilight';
      st.name = (p && p.name) || '小马';
      st.config = (p && p.config) ? Object.assign({}, p.config) : {};
      return st;
    }

    _resolveConfig(data) {
      if (data && data.config && typeof data.config === 'object' && Object.keys(data.config).length > 0) {
        return data.config;
      }
      if (data && data.charId && global.CertifiedPonies && global.CertifiedPonies.ROSTER) {
        const found = global.CertifiedPonies.ROSTER.find(c => c.id === data.charId);
        if (found && found.config) return found.config;
      }
      return (global.CertifiedPonies && global.CertifiedPonies.ROSTER && global.CertifiedPonies.ROSTER[0].config) || {};
    }

    _upsertRemotePlayer(data) {
      if (!data || !data.id || data.id === this.selfId) return null;
      const actorsMod = global.PonyvilleActors || (typeof PonyvilleActors !== 'undefined' ? PonyvilleActors : null);
      const PonyActor = actorsMod && actorsMod.PonyActor;
      if (!PonyActor) return null;

      let actor = this.remotePlayers.get(data.id);
      const cfg = this._resolveConfig(data);
      const displayName = data.displayName || data.name || '在线小马';
      const isGuest = data.accountType === 'guest';

      if (!actor) {
        actor = new PonyActor({
          id: 'mp_' + data.id,
          charId: data.charId || 'twilight',
          isPlayer: false,
          isRemotePlayer: true,
          remoteSessionId: data.id,
          accountType: data.accountType || 'guest',
          displayName,
          name: displayName,
          ponyName: data.name || '',
          homeLabel: isGuest ? '访客' : 'PonyChat 玩家',
          x: typeof data.x === 'number' ? data.x : 2538,
          y: typeof data.y === 'number' ? data.y : 2014,
          facingRight: !!data.facingRight,
          config: cfg,
        });
        actor._netX = actor.x;
        actor._netY = actor.y;
        actor._netZ = data.z || 0;
        actor._netVx = data.vx || 0;
        actor._netVy = data.vy || 0;
        this.remotePlayers.set(data.id, actor);
      } else {
        actor.displayName = displayName;
        actor.name = displayName;
        actor.ponyName = data.name || actor.ponyName;
        actor.charId = data.charId || actor.charId;
        actor.setConfig(cfg);
      }

      this._applyStateToActor(actor, data, true);
      return actor;
    }

    _applyStateToActor(actor, data, immediate) {
      if (!actor || !data) return;
      if (typeof data.x === 'number') {
        actor._netX = data.x;
        if (immediate || Math.hypot(data.x - actor.x, (data.y || actor.y) - actor.y) > 220) {
          actor.x = data.x;
        }
      }
      if (typeof data.y === 'number') {
        actor._netY = data.y;
        if (immediate || Math.hypot((data.x || actor.x) - actor.x, data.y - actor.y) > 220) {
          actor.y = data.y;
        }
      }
      if (typeof data.z === 'number') actor._netZ = data.z;
      if (typeof data.vx === 'number') actor._netVx = data.vx;
      if (typeof data.vy === 'number') actor._netVy = data.vy;
      if (data.facingRight !== undefined) actor.facingRight = !!data.facingRight;
      if (data.headTurn !== undefined) actor.headTurn = !!data.headTurn;
      if (data.flying !== undefined) actor.flying = !!(data.flying && actor.canFly());
      if (data.trotMode !== undefined) actor.trotMode = !!data.trotMode;
      if (data.posture && data.posture !== actor.posture) {
        if (immediate) actor.posture = data.posture;
        else actor.setPostureAnimated(data.posture, 0, true);
      }
      if (data.expr) actor.expr = data.expr;
      if (data.overlays && typeof data.overlays === 'object') {
        actor.overlays = Object.assign(
          { blush: false, tears: false, cry: false, hearts: false, sleepZzz: false },
          data.overlays
        );
      }
      if (data.earState) actor.earState = data.earState;
      if (data.heldItem !== undefined) actor.heldItem = data.heldItem || null;
      if (data.magicActive !== undefined) actor.magicActive = !!data.magicActive;
    }

    _handleMessage(msg) {
      switch (msg.type) {
        case 'welcome': {
          this.connected = true;
          this._reconnectAttempt = 0;
          this.selfId = msg.selfId || null;
          this.onlineCount = msg.onlineCount || 1;
          this.roomCount = msg.roomCount || 1;
          if (this.session) {
            if (msg.baseDisplayName) this.session.baseDisplayName = msg.baseDisplayName;
            if (msg.displayName) this.session.displayName = msg.displayName;
            this.session.sessionSlot = msg.sessionSlot || null;
            this.session.sessionCount = msg.sessionCount || 1;
          }
          this.remotePlayers.clear();
          const list = Array.isArray(msg.players) ? msg.players : [];
          for (let i = 0; i < list.length; i++) {
            this._upsertRemotePlayer(list[i]);
          }
          this._setStatus('在线');
          this._lastSig = '';
          this._notifyUI();
          if (this.session && this.session.mode === 'account' && msg.sessionCount > 1 && this.app && this.app.player) {
            this.app.player.say(
              `已多开进入小马谷：${msg.displayName}（当前 ${msg.sessionCount}/${msg.maxSessions || 4} 窗口）✨`,
              5.2
            );
          }
          break;
        }
        case 'player_identity': {
          if (msg.id && msg.id === this.selfId) {
            if (this.session) {
              if (msg.baseDisplayName) this.session.baseDisplayName = msg.baseDisplayName;
              if (msg.displayName) this.session.displayName = msg.displayName;
              this.session.sessionSlot = msg.sessionSlot || null;
              this.session.sessionCount = msg.sessionCount || 1;
            }
            this._notifyUI();
          } else if (msg.id) {
            const actor = this.remotePlayers.get(msg.id);
            if (actor && msg.displayName) {
              actor.displayName = msg.displayName;
              actor.name = msg.displayName;
              actor.sessionSlot = msg.sessionSlot || null;
              actor.sessionCount = msg.sessionCount || 1;
              this._notifyUI();
            }
          }
          break;
        }
        case 'room_snapshot': {
          this.onlineCount = msg.onlineCount || this.onlineCount;
          this.roomCount = msg.roomCount || 1;
          this.remotePlayers.clear();
          const list = Array.isArray(msg.players) ? msg.players : [];
          for (let i = 0; i < list.length; i++) {
            this._upsertRemotePlayer(list[i]);
          }
          this._notifyUI();
          break;
        }
        case 'player_join': {
          if (msg.onlineCount !== undefined) this.onlineCount = msg.onlineCount;
          if (msg.roomCount !== undefined) this.roomCount = msg.roomCount;
          const actor = this._upsertRemotePlayer(msg.player);
          if (actor && this.app && this.app.fx) {
            this.app.fx.addSparkles(actor.x, actor.y - 20, '#8ce8ff', 8);
          }
          this._notifyUI();
          break;
        }
        case 'player_leave': {
          if (msg.onlineCount !== undefined) this.onlineCount = msg.onlineCount;
          if (msg.roomCount !== undefined) this.roomCount = msg.roomCount;
          if (msg.id) this.remotePlayers.delete(msg.id);
          this._notifyUI();
          break;
        }
        case 'player_state': {
          const actor = this.remotePlayers.get(msg.id);
          if (actor) this._applyStateToActor(actor, msg, false);
          break;
        }
        case 'player_avatar': {
          const actor = this.remotePlayers.get(msg.id);
          if (actor) {
            if (msg.charId) actor.charId = msg.charId;
            if (msg.name) actor.ponyName = msg.name;
            if (msg.config) actor.setConfig(this._resolveConfig(msg));
            if (this.app && this.app.fx) {
              this.app.fx.addSparkles(actor.x, actor.y - 24, (actor.config && actor.config.coat) || '#ffd659', 10);
            }
          }
          this._notifyUI();
          break;
        }
        case 'player_chat': {
          const actor = this.remotePlayers.get(msg.id);
          if (actor && msg.text) {
            actor.say(msg.text, 6.5);
          }
          break;
        }
        case 'player_action': {
          const actor = this.remotePlayers.get(msg.id);
          if (!actor) break;
          const fx = this.app && this.app.fx;
          if (msg.kind === 'hop') {
            actor.triggerHop(fx);
          } else if (msg.kind === 'boop') {
            actor.triggerBoopAnim();
            if (fx) {
              const lookRight = actor.headTurn ? !actor.facingRight : actor.facingRight;
              fx.addHeart(actor.x + (lookRight ? 10 : -10), actor.y - 38, '#ff5c93');
            }
            if (msg.targetId && msg.targetId === this.selfId && this.app && this.app.player) {
              this.app.player.tempBlushTimer = 2.0;
              if (fx) fx.addHeart(this.app.player.x, this.app.player.y - 42, '#ff5c93');
            }
          } else if (msg.kind === 'ear_flick') {
            actor.triggerEarFlick();
          } else if (msg.kind === 'emote' && msg.actionId) {
            actor.playOfficialAction(msg.actionId, fx);
            if (msg.actionId === 'kiss' && msg.targetId === this.selfId && this.app && this.app.player) {
              this.app.player.tempBlushTimer = 2.8;
              if (fx) fx.addHeart(this.app.player.x, this.app.player.y - 42, '#f15f9d');
            }
          }
          break;
        }
        case 'replaced': {
          this._shouldReconnect = false;
          if (this.app && this.app.player) {
            this.app.player.say('你的账号已在其他设备进入小马谷，联机已断开。', 5.0);
          }
          break;
        }
        case 'error': {
          if (msg.code === 'session_limit_reached') {
            this._shouldReconnect = false;
            const reason = msg.message || '该账号已达到同时在线上限（最多允许 4 开），无法继续进入小马谷';
            this._blockedReason = reason;
            this._setStatus('多开已达上限 (4/4)');
            this._notifyUI();
            if (!this._entryBlockedNotified) {
              this._entryBlockedNotified = true;
              if (typeof this.options.onEntryBlocked === 'function') {
                this.options.onEntryBlocked(reason);
              }
            }
            break;
          }
          if (msg.message && this.app && this.app.player) {
            this.app.player.say(`联机提示：${msg.message}`, 4.5);
          }
          break;
        }
        default:
          break;
      }
    }

    sendStateNow() {
      if (!this.connected) return;
      const st = this._buildStatePayload();
      const sig = JSON.stringify(st);
      this._lastSig = sig;
      this._stateTimer = 0;
      this._keepaliveTimer = 0;
      st.type = 'state';
      this._send(st);
    }

    sendAvatar() {
      if (!this.connected || !this.app || !this.app.player) return;
      this._send({
        type: 'avatar',
        charId: this.app.player.charId || 'twilight',
        name: this.app.player.name || '小马',
        config: Object.assign({}, this.app.player.config || {}),
      });
    }

    sendChat(text) {
      if (!this.connected || !text) return;
      this._send({ type: 'chat', text: String(text).slice(0, 80) });
    }

    sendAction(kind, actionId, targetId) {
      if (!this.connected || !kind) return;
      const payload = { type: 'action', kind };
      if (actionId) payload.actionId = actionId;
      if (targetId) payload.targetId = targetId;
      this._send(payload);
    }

    sendRoomChange(roomId, x, y) {
      this.remotePlayers.clear();
      this._notifyUI();
      if (!this.connected) return;
      this._send({
        type: 'room',
        room: roomId || this.getCurrentRoomId(),
        x: Math.round(x || 0),
        y: Math.round(y || 0),
      });
    }

    tick(dt) {
      // Smoothly interpolate all remote players every frame (60fps)
      const world = this.app && this.app.world;
      const fx = this.app && this.app.fx;
      for (const actor of this.remotePlayers.values()) {
        if (typeof actor.updateRemote === 'function') {
          actor.updateRemote(dt, world, fx);
        } else {
          actor.updateTimers(dt, fx);
        }
      }

      if (!this.connected) return;

      this._heartbeatTimer += dt;
      if (this._heartbeatTimer >= HEARTBEAT_INTERVAL) {
        this._heartbeatTimer = 0;
        this._send({ type: 'ping' });
      }

      this._stateTimer += dt;
      this._keepaliveTimer += dt;
      if (this._stateTimer >= STATE_SYNC_INTERVAL) {
        const st = this._buildStatePayload();
        const sig = JSON.stringify(st);
        if (sig !== this._lastSig || this._keepaliveTimer >= STATE_KEEPALIVE_INTERVAL) {
          this._lastSig = sig;
          this._stateTimer = 0;
          this._keepaliveTimer = 0;
          st.type = 'state';
          this._send(st);
        }
      }
    }

    _notifyUI() {
      if (typeof this.options.onStatusChange === 'function') {
        this.options.onStatusChange({
          connected: this.connected,
          statusText: this._statusText,
          onlineCount: this.onlineCount,
          roomCount: this.roomCount,
          remotePlayers: this.getRemoteActors(),
          session: this.session,
        });
      }
    }
  }

  global.PonyvilleMultiplayer = {
    PonyvilleMultiplayerClient,
  };
})(window);
