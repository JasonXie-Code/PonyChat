(function (global) {
  'use strict';

  const GAME_TOKEN_KEY = 'ponychat_pt_game_token_v1';
  const SAVE_DEBOUNCE_MS = 1800;

  function resolveApiBase() {
    try {
      const params = new URLSearchParams(global.location && global.location.search || '');
      const override = params.get('apiBase');
      if (override && /^https?:\/\//i.test(override)) {
        return override.replace(/\/+$/, '');
      }
    } catch (e) {}

    const loc = global.location;
    if (!loc || !loc.hostname) return 'http://127.0.0.1:5000';
    const host = loc.hostname;
    const port = loc.port || '';
    if ((host === '127.0.0.1' || host === 'localhost') && port && port !== '5000') {
      return `http://${host}:5000`;
    }
    return loc.origin.replace(/\/+$/, '');
  }

  function resolveWsUrl(apiBase) {
    const base = (apiBase || resolveApiBase()).replace(/\/+$/, '');
    const wsBase = base.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
    return `${wsBase}/ws/ponytown`;
  }

  function loadStoredGameToken() {
    try {
      return global.localStorage.getItem(GAME_TOKEN_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function saveStoredGameToken(token) {
    try {
      if (token) global.localStorage.setItem(GAME_TOKEN_KEY, token);
      else global.localStorage.removeItem(GAME_TOKEN_KEY);
    } catch (e) {}
  }

  function getNativeAndroidToken() {
    try {
      const bridge = global.PonyChatAndroid;
      if (bridge && typeof bridge.getAuthToken === 'function') {
        return String(bridge.getAuthToken() || '').trim();
      }
    } catch (e) {}
    return '';
  }

  function randomGuestName() {
    const num = Math.floor(1000 + Math.random() * 9000);
    return `访客小马#${num}`;
  }

  class PonyvilleAuthController {
    constructor(app, options) {
      this.app = app;
      this.options = options || {};
      this.apiBase = resolveApiBase();
      this.wsUrl = resolveWsUrl(this.apiBase);
      this.session = {
        mode: null, // 'account' | 'guest'
        token: '',
        username: '',
        baseDisplayName: '',
        displayName: '',
        sessionSlot: null,
        sessionCount: 1,
        profile: null,
      };
      this._gateOpen = false;
      this._saveTimer = null;
      this._saving = false;
      this._quickCandidate = null;

      this._bindModalElements();
    }

    isGateOpen() {
      return this._gateOpen;
    }

    isGuest() {
      return this.session.mode === 'guest';
    }

    isAccount() {
      return this.session.mode === 'account';
    }

    _bindModalElements() {
      this.overlay = document.getElementById('entry-auth-overlay');
      this.quickBox = document.getElementById('auth-quick-box');
      this.quickNameEl = document.getElementById('auth-quick-name');
      this.quickBtn = document.getElementById('btn-auth-quick-enter');
      this.quickSwitchBtn = document.getElementById('btn-auth-quick-switch');
      this.form = document.getElementById('auth-login-form');
      this.userInput = document.getElementById('auth-username');
      this.passInput = document.getElementById('auth-password');
      this.loginBtn = document.getElementById('btn-auth-login');
      this.guestNameInput = document.getElementById('auth-guest-name');
      this.guestBtn = document.getElementById('btn-auth-guest');
      this.errorEl = document.getElementById('auth-error-msg');
      this.closeBtn = document.getElementById('btn-auth-close');
      this.onlineHintEl = document.getElementById('auth-online-hint');

      if (this.form) {
        this.form.addEventListener('submit', (e) => {
          e.preventDefault();
          this._handleAccountLogin();
        });
      }
      if (this.guestBtn) {
        this.guestBtn.addEventListener('click', () => this._handleGuestLogin());
      }
      if (this.quickBtn) {
        this.quickBtn.addEventListener('click', () => {
          if (this._quickCandidate) {
            this._handleQuickEnter();
          }
        });
      }
      if (this.quickSwitchBtn) {
        this.quickSwitchBtn.addEventListener('click', () => {
          this._quickCandidate = null;
          saveStoredGameToken('');
          if (this.quickBox) this.quickBox.hidden = true;
          if (this.userInput) this.userInput.focus();
        });
      }
      if (this.closeBtn) {
        this.closeBtn.addEventListener('click', () => {
          if (this.session.mode) this.closeGate();
        });
      }
    }

    _setError(msg) {
      if (!this.errorEl) return;
      if (!msg) {
        this.errorEl.textContent = '';
        this.errorEl.hidden = true;
      } else {
        this.errorEl.textContent = msg;
        this.errorEl.hidden = false;
      }
    }

    _setBusy(busy) {
      if (this.loginBtn) {
        this.loginBtn.disabled = !!busy;
        this.loginBtn.textContent = busy ? '正在登录...' : '登录 PonyChat 账号并进入';
      }
      if (this.guestBtn) this.guestBtn.disabled = !!busy;
      if (this.quickBtn) this.quickBtn.disabled = !!busy;
    }

    async startEntry() {
      const nativeToken = getNativeAndroidToken();
      const storedToken = loadStoredGameToken();
      const autoToken = nativeToken || storedToken;
      if (autoToken) {
        try {
          const res = await fetch(`${this.apiBase}/api/ponytown/auth/token-exchange`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: autoToken, enter: true }),
          });
          const data = await res.json().catch(() => ({}));
          if (res.status === 409) {
            this.blockEntry(data.detail || data.message || '该账号已达到同时在线上限（最多允许 4 开），无法继续进入小马谷');
            return false;
          }
          if (res.ok && data && data.success && data.game_token && data.user) {
            this._completeAccountSession(data);
            return true;
          }
          if (res.status === 401 && autoToken === storedToken && !nativeToken) {
            saveStoredGameToken('');
          }
        } catch (e) {
          // Preserve stored token on transient network error; fall back to login gate
        }
      }
      this.openGate(false);
      return false;
    }

    openGate(allowDismiss) {
      this._gateOpen = true;
      this._setError('');
      if (this.closeBtn) {
        this.closeBtn.hidden = !(allowDismiss && this.session.mode);
      }
      if (this.overlay) {
        this.overlay.classList.add('open');
        this.overlay.hidden = false;
      }
      this._refreshOnlineHint();
      this._probeSavedToken();
    }

    blockEntry(message) {
      if (this._saveTimer) {
        clearTimeout(this._saveTimer);
        this._saveTimer = null;
      }
      this.session = {
        mode: null,
        token: '',
        username: '',
        baseDisplayName: '',
        displayName: '',
        sessionSlot: null,
        sessionCount: 1,
        profile: null,
      };
      this.openGate(false);
      this._setError(message || '该账号已达到同时在线上限（最多允许 4 开），无法继续进入小马谷');
    }

    closeGate() {
      this._gateOpen = false;
      if (this.overlay) {
        this.overlay.classList.remove('open');
        this.overlay.hidden = true;
      }
    }

    async _refreshOnlineHint() {
      if (!this.onlineHintEl) return;
      try {
        const res = await fetch(`${this.apiBase}/api/ponytown/status`, { method: 'GET' });
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.success) {
          this.onlineHintEl.textContent = `🌐 联机服务器在线 · 当前 ${data.online_count || 0} 位小马在线`;
          this.onlineHintEl.hidden = false;
        }
      } catch (e) {
        this.onlineHintEl.textContent = '🌐 联机服务连接待就绪（进入后仍可本地游玩并自动重连）';
        this.onlineHintEl.hidden = false;
      }
    }

    async _probeSavedToken() {
      if (this.quickBox) this.quickBox.hidden = true;
      this._quickCandidate = null;
      const candidateToken = loadStoredGameToken() || getNativeAndroidToken();
      if (!candidateToken) return;

      try {
        const res = await fetch(`${this.apiBase}/api/ponytown/auth/token-exchange`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: candidateToken, enter: false }),
        });
        if (!res.ok) {
          if (res.status === 401 && candidateToken === loadStoredGameToken()) saveStoredGameToken('');
          return;
        }
        const data = await res.json();
        if (data && data.success && data.game_token && data.user) {
          this._quickCandidate = data;
          if (this.quickNameEl) {
            const nick = data.user.nickname || data.user.username;
            const baseLabel = nick === data.user.username
              ? nick
              : `${nick} (@${data.user.username})`;
            const active = Number(data.active_sessions || 0);
            const maxSess = Number(data.max_sessions || 4);
            this.quickNameEl.textContent = active > 0
              ? `${baseLabel} · 当前 ${active}/${maxSess} 在线`
              : baseLabel;
          }
          if (this.quickBox) this.quickBox.hidden = false;
        }
      } catch (e) {
        // Ignore network errors during background probe
      }
    }

    async _handleQuickEnter() {
      const candidate = this._quickCandidate;
      if (!candidate || !candidate.game_token) return;
      this._setError('');
      this._setBusy(true);
      try {
        const res = await fetch(`${this.apiBase}/api/ponytown/auth/token-exchange`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: candidate.game_token, enter: true }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 409) {
          this._setError(data.detail || data.message || '该账号已达到同时在线上限（最多允许 4 开），无法继续进入小马谷');
          this._probeSavedToken();
          return;
        }
        if (!res.ok || !data.success) {
          if (res.status === 401) {
            saveStoredGameToken('');
            this._quickCandidate = null;
            if (this.quickBox) this.quickBox.hidden = true;
          }
          this._setError(data.detail || data.message || '登录状态已失效，请重新登录');
          return;
        }
        this._completeAccountSession(data);
      } catch (e) {
        this._setError('无法连接到 PonyChat 服务器，请检查网络或选择访客登录');
      } finally {
        this._setBusy(false);
      }
    }

    async _handleAccountLogin() {
      const username = this.userInput ? this.userInput.value.trim() : '';
      const password = this.passInput ? this.passInput.value : '';
      if (!username || !password) {
        this._setError('请输入 PonyChat 用户名和密码');
        return;
      }
      this._setError('');
      this._setBusy(true);
      try {
        const res = await fetch(`${this.apiBase}/api/ponytown/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          this._setError(data.detail || data.message || '登录失败，请检查账号密码');
          return;
        }
        if (this.passInput) this.passInput.value = '';
        this._completeAccountSession(data);
      } catch (e) {
        this._setError('无法连接到 PonyChat 服务器，请检查网络或选择访客登录');
      } finally {
        this._setBusy(false);
      }
    }

    _completeAccountSession(data) {
      const user = data.user || {};
      const profile = data.profile || {};
      const token = data.game_token || '';
      saveStoredGameToken(token);

      let urlCharId = '';
      try {
        urlCharId = new URLSearchParams(global.location && global.location.search || '').get('char') || '';
      } catch (e) {}

      let needsProfileSync = false;
      if (global.CertifiedPonies && global.CertifiedPonies.CustomStore) {
        const store = global.CertifiedPonies.CustomStore;
        store.setEphemeralMode(false);
        const localOcs = typeof store.list === 'function' ? store.list() : [];
        const remoteOcs = Array.isArray(profile.custom_ocs) ? profile.custom_ocs : [];
        if (remoteOcs.length > 0 || localOcs.length > 0) {
          // Merge remote OCs with any newly created/edited local OC (especially ?char= from pony-creator.html!)
          const mergedMap = new Map();
          for (const oc of remoteOcs) {
            if (oc && oc.id) mergedMap.set(oc.id, oc);
          }
          for (const oc of localOcs) {
            if (!oc || !oc.id) continue;
            if (!mergedMap.has(oc.id) || (urlCharId && oc.id === urlCharId)) {
              mergedMap.set(oc.id, oc);
              needsProfileSync = true;
            }
          }
          const targetActive = urlCharId || profile.active_char_id || undefined;
          store.replaceAll(Array.from(mergedMap.values()), targetActive);
        } else if (urlCharId || profile.active_char_id) {
          store.setActive(urlCharId || profile.active_char_id);
        }
      }

      const baseName = user.nickname || user.username || '小马';
      this.session = {
        mode: 'account',
        token,
        username: user.username || '',
        baseDisplayName: baseName,
        displayName: baseName,
        sessionSlot: null,
        sessionCount: 1,
        profile,
      };
      this.closeGate();
      if (typeof this.options.onAuthenticated === 'function') {
        this.options.onAuthenticated(this.session);
      }
      if (needsProfileSync) {
        this.scheduleProfileSave();
      }
    }

    _handleGuestLogin() {
      const rawName = this.guestNameInput ? this.guestNameInput.value.trim() : '';
      const displayName = rawName ? rawName.slice(0, 20) : randomGuestName();

      if (global.CertifiedPonies && global.CertifiedPonies.CustomStore) {
        global.CertifiedPonies.CustomStore.setEphemeralMode(true);
      }

      this.session = {
        mode: 'guest',
        token: '',
        username: '',
        baseDisplayName: displayName,
        displayName,
        sessionSlot: null,
        sessionCount: 1,
        profile: null,
      };
      this.closeGate();
      if (typeof this.options.onAuthenticated === 'function') {
        this.options.onAuthenticated(this.session);
      }
    }

    logoutToGate() {
      if (this._saveTimer) {
        clearTimeout(this._saveTimer);
        this._saveTimer = null;
      }
      saveStoredGameToken('');
      this._quickCandidate = null;
      if (this.quickBox) this.quickBox.hidden = true;
      this.session = {
        mode: null,
        token: '',
        username: '',
        baseDisplayName: '',
        displayName: '',
        sessionSlot: null,
        sessionCount: 1,
        profile: null,
      };
      this.openGate(false);
    }

    scheduleProfileSave() {
      // 访客模式严格不保存任何资料
      if (!this.isAccount() || !this.session.token) return;
      if (this._saveTimer) clearTimeout(this._saveTimer);
      this._saveTimer = setTimeout(() => {
        this._saveTimer = null;
        this.saveProfileNow();
      }, SAVE_DEBOUNCE_MS);
    }

    async saveProfileNow() {
      if (!this.isAccount() || !this.session.token || this._saving) return;
      const app = this.app;
      if (!app || !app.player) return;

      const customOcs = (global.CertifiedPonies && global.CertifiedPonies.CustomStore)
        ? global.CertifiedPonies.CustomStore.list()
        : [];
      const payload = {
        active_char_id: (app.activeChar && app.activeChar.id) || app.player.charId || 'twilight',
        display_name: this.session.baseDisplayName || this.session.displayName,
        custom_ocs: customOcs,
        last_scene: app.activeInteriorId ? `interior:${app.activeInteriorId}` : 'ponyville',
        last_x: Math.round(app.player.x),
        last_y: Math.round(app.player.y),
        season: app.season || 'summer',
        time_idx: typeof app.timeIdx === 'number' ? app.timeIdx : 0,
      };

      this._saving = true;
      try {
        const res = await fetch(`${this.apiBase}/api/ponytown/profile`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.session.token}`,
          },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data && data.profile) {
            this.session.profile = data.profile;
          }
        }
      } catch (e) {
        // Silent retry on next state change
      } finally {
        this._saving = false;
      }
    }
  }

  global.PonyvilleAuth = {
    resolveApiBase,
    resolveWsUrl,
    randomGuestName,
    PonyvilleAuthController,
  };
})(window);
