'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const PONYTOWN_DIR = path.resolve(__dirname, '..');

function loadBrowserScripts(files) {
  const ctx = {
    window: {},
    globalThis: {},
    Math,
    Map,
    Set,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    JSON,
    console,
  };
  ctx.self = ctx.window;
  ctx.global = ctx.window;
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  for (const rel of files) {
    const abs = path.join(PONYTOWN_DIR, rel);
    const raw = fs.readFileSync(abs);
    assert.ok(!(raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf), `${rel} must not have UTF-8 BOM`);
    vm.runInContext(raw.toString('utf8'), ctx, { filename: rel });
  }
  return ctx.window;
}

test('every Ponyville resident and certified character has exactly 12 unique personal greetings', () => {
  const win = loadBrowserScripts([
    'js/certified-ponies.js',
    'js/ponyville-residents.js',
  ]);

  const roster = win.CertifiedPonies.ROSTER;
  const residents = win.PonyvilleResidents.RESIDENTS;
  assert.equal(roster.length, 27, 'expected 27 certified characters');
  assert.equal(residents.length, 138, 'expected 138 Ponyville residents');

  const allEntries = [...roster, ...residents];
  const globalSeen = new Map();
  const boilerplateSnippets = [
    '欢迎常来串门！✨',
    '今天小马谷的微风真舒服，刚从',
    '门口的长椅坐会儿歇歇脚哦！🏡',
  ];

  for (const entry of allEntries) {
    assert.ok(Array.isArray(entry.greetings), `${entry.id} greetings should be an array`);
    assert.equal(entry.greetings.length, 12, `${entry.id} should have exactly 12 greetings`);
    const localSeen = new Set();
    for (const line of entry.greetings) {
      assert.equal(typeof line, 'string', `${entry.id} greeting must be string`);
      assert.ok(line.trim().length > 0, `${entry.id} greeting must be non-empty`);
      assert.equal(line, line.trim(), `${entry.id} greeting must not have stray edge whitespace`);
      assert.ok(!localSeen.has(line), `${entry.id} has duplicate greeting: ${line}`);
      localSeen.add(line);
      assert.ok(
        !globalSeen.has(line),
        `duplicate greeting shared between ${globalSeen.get(line)} and ${entry.id}: ${line}`
      );
      globalSeen.set(line, entry.id);
      if (entry.canon === false) {
        for (const snippet of boilerplateSnippets) {
          assert.ok(!line.includes(snippet), `${entry.id} still contains boilerplate: ${line}`);
        }
      }
    }
  }

  assert.equal(globalSeen.size, allEntries.length * 12, 'all 1,980 greetings must be globally unique');
});

test('PonyActor.pickGreeting cycles through all 12 lines per bag without immediate boundary repeats', () => {
  const win = loadBrowserScripts([
    'js/certified-ponies.js',
    'js/ponyville-residents.js',
    'js/ponyville-actors.js',
  ]);
  const sample = win.PonyvilleResidents.RESIDENTS[0];
  const actor = new win.PonyvilleActors.PonyActor({
    id: 'res_' + sample.id,
    charId: sample.id,
    isPlayer: false,
    name: sample.zhName,
    greetings: sample.greetings,
    x: 100,
    y: 100,
    config: sample.config,
  });

  let prev = null;
  for (let round = 0; round < 5; round++) {
    const seen = new Set();
    for (let i = 0; i < 12; i++) {
      const line = actor.pickGreeting();
      assert.notEqual(line, prev, `repeated greeting back-to-back on round ${round} step ${i}`);
      seen.add(line);
      prev = line;
    }
    assert.equal(seen.size, 12, `round ${round} should surface all 12 greetings once`);
  }
});
