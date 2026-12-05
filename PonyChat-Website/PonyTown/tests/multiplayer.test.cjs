const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

function makeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    _map: map,
  };
}

test('CustomStore ephemeral mode isolates guest changes from localStorage', () => {
  const localStorage = makeStorage();
  const window = { localStorage };
  const script = fs.readFileSync(require.resolve('../js/certified-ponies.js'), 'utf8');
  vm.runInNewContext(script, { window, localStorage });

  const store = window.CertifiedPonies.CustomStore;
  // Account mode saves to localStorage
  store.setEphemeralMode(false);
  store.save({ id: 'oc_acc', zhName: '账号小马', config: { coat: '#ffffff' } });
  store.setActive('oc_acc');
  assert.equal(localStorage._map.size, 2);
  assert.equal(store.list().length, 1);

  // Switch to guest ephemeral mode: does NOT read or overwrite localStorage
  store.setEphemeralMode(true);
  assert.equal(store.list().length, 0);
  store.save({ id: 'oc_guest', zhName: '访客小马', config: { coat: '#123456' } });
  store.setActive('oc_guest');
  assert.equal(store.list().length, 1);
  assert.equal(store.getActive(), 'oc_guest');

  // Switch back to persistent mode: original account data untouched, guest data gone
  store.setEphemeralMode(false);
  assert.equal(store.list().length, 1);
  assert.equal(store.list()[0].id, 'oc_acc');
  assert.equal(store.getActive(), 'oc_acc');
});

test('PonyvilleAuth resolves dev and production API/WS URLs cleanly', () => {
  const localStorage = makeStorage();
  const window = {
    localStorage,
    location: { hostname: '127.0.0.1', port: '8088', origin: 'http://127.0.0.1:8088', search: '' },
    URLSearchParams,
  };
  const script = fs.readFileSync(require.resolve('../js/ponyville-auth.js'), 'utf8');
  vm.runInNewContext(script, { window, document: { getElementById: () => null }, URLSearchParams });

  assert.equal(window.PonyvilleAuth.resolveApiBase(), 'http://127.0.0.1:5000');
  assert.equal(window.PonyvilleAuth.resolveWsUrl('https://pt.ponychat.org'), 'wss://pt.ponychat.org/ws/ponytown');
});

test('PonyvilleAuth.startEntry auto-logs in silently when Android App provides auth token', async () => {
  const localStorage = makeStorage();
  let authedSession = null;
  const window = {
    localStorage,
    location: { hostname: 'pt.ponychat.org', port: '', origin: 'https://pt.ponychat.org', search: '' },
    URLSearchParams,
    PonyChatAndroid: { getAuthToken: () => 'android_valid_token' },
  };
  const fakeFetch = async () => ({
    ok: true,
    json: async () => ({
      success: true,
      game_token: 'pt_game_tok',
      user: { username: 'twilight', nickname: '紫悦' },
      profile: { active_char_id: 'twilight' },
    }),
  });
  const script = fs.readFileSync(require.resolve('../js/ponyville-auth.js'), 'utf8');
  vm.runInNewContext(script, {
    window,
    document: { getElementById: () => null },
    URLSearchParams,
    fetch: fakeFetch,
  });

  const auth = new window.PonyvilleAuth.PonyvilleAuthController({}, {
    onAuthenticated: (s) => { authedSession = s; },
  });
  const skippedGate = await auth.startEntry();
  assert.equal(skippedGate, true);
  assert.equal(auth.isGateOpen(), false);
  assert.equal(authedSession.mode, 'account');
  assert.equal(authedSession.username, 'twilight');
});

test('PonyvilleMultiplayerClient handles welcome, join, state, chat, and leave frames', () => {
  const sent = [];
  class FakeWebSocket {
    constructor(url) {
      this.url = url;
      this.readyState = 1;
    }
    send(data) { sent.push(JSON.parse(data)); }
    close() { this.readyState = 3; }
  }
  FakeWebSocket.OPEN = 1;

  class FakeActor {
    constructor(opts) {
      Object.assign(this, opts);
      this.posture = 'stand';
      this.overlays = {};
      this.speech = null;
    }
    canFly() { return true; }
    setConfig(c) { this.config = c; }
    setPostureAnimated(p) { this.posture = p; }
    say(text) { this.speech = { text }; }
    updateTimers() {}
  }

  const window = {
    WebSocket: FakeWebSocket,
    PonyvilleActors: { PonyActor: FakeActor },
    CertifiedPonies: { ROSTER: [{ id: 'twilight', config: { coat: '#cc99ff' } }] },
  };
  const script = fs.readFileSync(require.resolve('../js/ponyville-multiplayer.js'), 'utf8');
  vm.runInNewContext(script, { window, WebSocket: FakeWebSocket, setTimeout, clearTimeout });

  const app = {
    activeInteriorId: null,
    player: { charId: 'twilight', name: '紫悦', x: 100, y: 200, z: 0, vx: 0, vy: 0, config: { coat: '#cc99ff' } },
    fx: { addSparkles() {}, addHeart() {} },
  };
  const mp = new window.PonyvilleMultiplayer.PonyvilleMultiplayerClient(app);
  mp.connect({ mode: 'guest', displayName: '访客A' }, 'ws://127.0.0.1:5000/ws/ponytown');
  mp.ws.onopen();
  assert.equal(sent[0].type, 'hello');
  assert.equal(sent[0].mode, 'guest');

  mp.ws.onmessage({
    data: JSON.stringify({
      type: 'welcome',
      selfId: 'g_1',
      onlineCount: 2,
      roomCount: 2,
      players: [{ id: 'u_2', accountType: 'account', displayName: '紫悦玩家', charId: 'twilight', x: 150, y: 220 }],
    }),
  });
  assert.equal(mp.connected, true);
  assert.equal(mp.getRemoteActors().length, 1);

  mp.ws.onmessage({
    data: JSON.stringify({ type: 'player_chat', id: 'u_2', text: '大家好！' }),
  });
  assert.equal(mp.remotePlayers.get('u_2').speech.text, '大家好！');

  mp.ws.onmessage({
    data: JSON.stringify({ type: 'player_leave', id: 'u_2', onlineCount: 1, roomCount: 1 }),
  });
  assert.equal(mp.getRemoteActors().length, 0);
  mp.disconnect(true);
});

test('real PonyvilleActors + PonyvilleMultiplayerClient spawn visible remote players with chat and golden shadows', () => {
  const sent = [];
  class FakeWebSocket {
    constructor(url) { this.url = url; this.readyState = 1; }
    send(data) { sent.push(JSON.parse(data)); }
    close() { this.readyState = 3; }
  }
  FakeWebSocket.OPEN = 1;

  const ctx = vm.createContext({
    window: {},
    WebSocket: FakeWebSocket,
    Math,
    setTimeout,
    clearTimeout,
    PonyTownExact: {
      PonyTownExactBank: class {
        constructor() {}
        setConfig() {}
        getFrame() { return { width: 64, height: 64, kind: 'frame' }; }
        getShadowCanvas(pose, fr, right, tint) { return { width: 64, height: 64, kind: 'shadow', tint }; }
      },
    },
  });
  ctx.window = ctx;
  // Load REAL ponyville-actors.js and ponyville-multiplayer.js (no mocked window.PonyvilleActors!)
  vm.runInContext(fs.readFileSync(require.resolve('../js/ponyville-actors.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(require.resolve('../js/ponyville-multiplayer.js'), 'utf8'), ctx);
  assert.ok(ctx.window.PonyvilleActors && ctx.window.PonyvilleActors.PonyActor, 'ponyville-actors.js must publish window.PonyvilleActors');

  const { PonyActor } = ctx.window.PonyvilleActors;
  const { PonyvilleMultiplayerClient } = ctx.window.PonyvilleMultiplayer;

  const app = {
    activeInteriorId: null,
    player: { charId: 'twilight', name: '紫悦', x: 2538, y: 2014, z: 0, vx: 0, vy: 0, config: { coat: '#cc99ff' } },
    fx: { addSparkles() {}, addHeart() {} },
  };
  const mp = new PonyvilleMultiplayerClient(app);
  mp.connect({ mode: 'guest', displayName: '访客A' }, 'wss://pt.ponychat.org/ws/ponytown');
  mp.ws.onopen();
  mp.ws.onmessage({
    data: JSON.stringify({
      type: 'welcome',
      selfId: 'g_self',
      onlineCount: 2,
      roomCount: 2,
      players: [{
        id: 'u_peer', accountType: 'account', displayName: '真人伙伴', charId: 'rainbow_dash',
        x: 2580, y: 2014, config: { coat: '#9ce0ff' }
      }],
    }),
  });
  const remotes = mp.getRemoteActors();
  assert.equal(remotes.length, 1, 'real remote player must spawn via window.PonyvilleActors');
  const remote = remotes[0];
  assert.equal(remote.isRemotePlayer, true);
  assert.equal(remote.isPlayer, false);

  mp.ws.onmessage({ data: JSON.stringify({ type: 'player_chat', id: 'u_peer', text: '能看到我说话吗！' }) });
  assert.equal(remote.speech.text, '能看到我说话吗！');
  assert.equal(remote.speech.timer, 6.5);

  const makeMockBank = () => ({
    getFrame: () => ({ width: 64, height: 64, kind: 'frame' }),
    getShadowCanvas: (pose, fr, right, tint) => ({ width: 64, height: 64, kind: 'shadow', tint }),
  });
  const makeDrawCtx = () => {
    const ops = [];
    return {
      ops,
      globalCompositeOperation: 'source-over',
      drawImage(img, x, y) {
        ops.push({ kind: img.kind, tint: img.tint || null, op: this.globalCompositeOperation, x, y });
      },
    };
  };

  const local = new PonyActor({ id: 'player', isPlayer: true, isRemotePlayer: false, name: '我', x: 100, y: 120, config: {} });
  const aiNpc = new PonyActor({ id: 'npc_1', isPlayer: false, isRemotePlayer: false, name: 'AI居民', x: 100, y: 120, config: {} });
  local.getBank = makeMockBank;
  aiNpc.getBank = makeMockBank;
  remote.getBank = makeMockBank;

  const localCtx = makeDrawCtx();
  local.draw(localCtx, 0, 0, 0, 0, 'rgba(78, 26, 10, 0.34)');
  const localShadows = localCtx.ops.filter(o => o.kind === 'shadow');
  assert.equal(localShadows.length, 1);
  assert.equal(localShadows[0].op, 'multiply');
  assert.equal(localShadows[0].tint, 'rgba(78, 26, 10, 0.34)');

  const aiCtx = makeDrawCtx();
  aiNpc.draw(aiCtx, 0, 0, 0, 0, 'rgba(78, 26, 10, 0.34)');
  const aiShadows = aiCtx.ops.filter(o => o.kind === 'shadow');
  assert.equal(aiShadows.length, 1);
  assert.equal(aiShadows[0].op, 'multiply');
  assert.equal(aiShadows[0].tint, 'rgba(78, 26, 10, 0.34)');

  const remoteCtx = makeDrawCtx();
  remote.draw(remoteCtx, 0, 0, 0, 0, 'rgba(78, 26, 10, 0.34)');
  const remoteShadows = remoteCtx.ops.filter(o => o.kind === 'shadow');
  assert.ok(remoteShadows.length >= 2, 'remote real player must draw golden shadow core and glow');
  assert.ok(remoteShadows.every(s => s.op === 'source-over'), 'golden shadow must render with source-over, not multiply');
  assert.ok(remoteShadows.some(s => s.tint && s.tint.includes('255, 214, 56')), 'remote player shadow must use golden tint');

  mp.disconnect(true);
});

test('PonyvilleAuth blocks entry on HTTP 409 session limit and preserves baseDisplayName when saving', async () => {
  const localStorage = makeStorage();
  let errorText = '';
  const els = {
    'auth-error-msg': { set textContent(v) { errorText = v; }, get textContent() { return errorText; }, hidden: true },
    'entry-auth-overlay': { classList: { add() {}, remove() {} }, hidden: true },
    'btn-auth-close': { hidden: true, addEventListener() {} },
  };
  const window = {
    localStorage,
    location: { hostname: 'pt.ponychat.org', port: '', origin: 'https://pt.ponychat.org', search: '' },
    URLSearchParams,
    PonyChatAndroid: { getAuthToken: () => 'android_full_token' },
  };
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, body: init && init.body ? JSON.parse(init.body) : null });
    if (url.endsWith('/api/ponytown/auth/token-exchange') && init && JSON.parse(init.body).enter) {
      return {
        ok: false,
        status: 409,
        json: async () => ({ detail: '该账号已达到同时在线上限（最多允许 4 开），无法继续进入小马谷' }),
      };
    }
    return { ok: true, status: 200, json: async () => ({ success: true, profile: {} }) };
  };
  const script = fs.readFileSync(require.resolve('../js/ponyville-auth.js'), 'utf8');
  vm.runInNewContext(script, {
    window,
    document: { getElementById: (id) => els[id] || null },
    URLSearchParams,
    fetch: fakeFetch,
  });

  let authed = false;
  const auth = new window.PonyvilleAuth.PonyvilleAuthController({
    activeChar: { id: 'twilight' },
    player: { charId: 'twilight', x: 100, y: 200 },
    season: 'summer',
    timeIdx: 0,
  }, {
    onAuthenticated: () => { authed = true; },
  });

  const entered = await auth.startEntry();
  assert.equal(entered, false);
  assert.equal(authed, false);
  assert.equal(auth.isGateOpen(), true);
  assert.ok(errorText.includes('4 开'), `expected 4-session limit error, got: ${errorText}`);

  // When multi-boxed as II·紫悦, saveProfileNow must send clean baseDisplayName '紫悦'
  auth.session = {
    mode: 'account',
    token: 'tok',
    username: 'twilight',
    baseDisplayName: '紫悦',
    displayName: 'II·紫悦',
    sessionSlot: 2,
    sessionCount: 2,
    profile: {},
  };
  await auth.saveProfileNow();
  const saveCall = calls.find(c => c.url.endsWith('/api/ponytown/profile'));
  assert.ok(saveCall);
  assert.equal(saveCall.body.display_name, '紫悦');
});

test('PonyvilleMultiplayerClient updates Roman numeral identities dynamically and blocks entry on code 4003', () => {
  const sent = [];
  class FakeWebSocket {
    constructor(url) { this.url = url; this.readyState = 1; }
    send(data) { sent.push(JSON.parse(data)); }
    close() { this.readyState = 3; }
  }
  FakeWebSocket.OPEN = 1;

  class FakeActor {
    constructor(opts) { Object.assign(this, opts); this.posture = 'stand'; this.overlays = {}; }
    canFly() { return true; }
    setConfig(c) { this.config = c; }
    say(text) { this.speech = { text }; }
    updateTimers() {}
  }

  const window = {
    WebSocket: FakeWebSocket,
    PonyvilleActors: { PonyActor: FakeActor },
    CertifiedPonies: { ROSTER: [{ id: 'twilight', config: { coat: '#cc99ff' } }] },
  };
  const script = fs.readFileSync(require.resolve('../js/ponyville-multiplayer.js'), 'utf8');
  vm.runInNewContext(script, { window, WebSocket: FakeWebSocket, setTimeout, clearTimeout });

  let blockedMsg = null;
  const session = { mode: 'account', token: 'tok', username: 'alice', baseDisplayName: '爱丽丝', displayName: '爱丽丝' };
  const app = {
    activeInteriorId: null,
    player: { charId: 'twilight', name: '紫悦', x: 100, y: 200, z: 0, vx: 0, vy: 0, config: {}, say() {} },
    fx: { addSparkles() {}, addHeart() {} },
  };
  const mp = new window.PonyvilleMultiplayer.PonyvilleMultiplayerClient(app, {
    onEntryBlocked: (msg) => { blockedMsg = msg; },
  });
  mp.connect(session, 'wss://pt.ponychat.org/ws/ponytown');
  mp.ws.onopen();

  // Welcome solo (no prefix)
  mp.ws.onmessage({
    data: JSON.stringify({
      type: 'welcome',
      selfId: 'u_1',
      displayName: '爱丽丝',
      baseDisplayName: '爱丽丝',
      sessionSlot: 1,
      sessionCount: 1,
      onlineCount: 1,
      roomCount: 1,
      players: [],
    }),
  });
  assert.equal(session.displayName, '爱丽丝');
  assert.equal(session.sessionCount, 1);

  // 2nd window joins -> server renames self to I·爱丽丝 and joins remote II·爱丽丝
  mp.ws.onmessage({
    data: JSON.stringify({
      type: 'player_identity',
      id: 'u_1',
      displayName: 'I·爱丽丝',
      baseDisplayName: '爱丽丝',
      sessionSlot: 1,
      sessionCount: 2,
    }),
  });
  assert.equal(session.displayName, 'I·爱丽丝');
  assert.equal(session.sessionSlot, 1);
  assert.equal(session.sessionCount, 2);

  mp.ws.onmessage({
    data: JSON.stringify({
      type: 'player_join',
      onlineCount: 2,
      roomCount: 2,
      player: { id: 'u_2', accountType: 'account', displayName: 'II·爱丽丝', charId: 'pinkie', x: 120, y: 210 },
    }),
  });
  assert.equal(mp.remotePlayers.get('u_2').displayName, 'II·爱丽丝');

  // Remote identity updates dynamically when renamed
  mp.ws.onmessage({
    data: JSON.stringify({
      type: 'player_identity',
      id: 'u_2',
      displayName: '爱丽丝',
      baseDisplayName: '爱丽丝',
      sessionSlot: 1,
      sessionCount: 1,
    }),
  });
  assert.equal(mp.remotePlayers.get('u_2').displayName, '爱丽丝');
  assert.equal(mp.remotePlayers.get('u_2').name, '爱丽丝');

  // 5th session blocked via error + close 4003 -> triggers onEntryBlocked & disables reconnect
  mp.ws.onmessage({
    data: JSON.stringify({
      type: 'error',
      code: 'session_limit_reached',
      maxSessions: 4,
      message: '该账号已达到同时在线上限（最多允许 4 开），无法继续进入小马谷',
    }),
  });
  mp.ws.onclose({ code: 4003 });
  assert.equal(mp._shouldReconnect, false);
  assert.ok(blockedMsg && blockedMsg.includes('4 开'));
});
