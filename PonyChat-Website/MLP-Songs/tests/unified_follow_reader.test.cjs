/* Presentation regressions. Cached admitted API inputs are supplied explicitly;
 * these checks are not source/audio approval or browser visual acceptance. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const model = require('../web/follow/unified/model.js');
const publicModel = require('../web/follow/unified/model-smile-compat-v1.js');
const notation = require('../web/follow/unified/notation.js');
const payloadRoot = process.env.UNIFIED_FOLLOW_PAYLOADS;
const sidecarRoot = path.join(root, 'web/follow/layouts');
const sizes = [.9, 1, 1.15, 1.3];
const widths = [375, 1280];

const id = row => String(row.id ?? row.sourcePhysicalId ?? row.originalSourceNoteId ?? row.sourceNoteId);
const sourceId = row => String(row.sourcePhysicalId ?? row.originalSourceNoteId ?? row.id ?? row.sourceNoteId);
const sorted = values => [...values].sort();
const read = filename => JSON.parse(fs.readFileSync(filename, 'utf8'));
const productionConfig = path.resolve(root, '../../var/music-site/config.json');
const frozenPolicyPath = fs.existsSync(productionConfig) ?
  path.join(read(productionConfig).web_root, 'follow/policy.js') : path.join(root, 'web/follow/policy.js');
const policyContext = {window:{MusicUnifiedModel:model}};
vm.runInNewContext(fs.readFileSync(frozenPolicyPath, 'utf8'), policyContext);
vm.runInNewContext(fs.readFileSync(path.join(root, 'web/follow/unified/policy.js'), 'utf8'), policyContext);
const policy = policyContext.window.MusicFollowPolicy;
const escapes = value => String(value).replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
})[char]);

test('a legacy numbered cursor requires one exact note in the same source part', () => {
  const event = {time:4, endTime:4.4, measure:'12', partId:'P1', beatInMeasure:1, pitch:'F#4'};
  const token = {eventIndex:16, time:4, measure:12, sourcePart:'P1', beat:1, pitch:'F#4'};
  const alternate = {...token, eventIndex:17, sourcePart:'P2'};
  assert.equal(policy.cursorPair([event], [alternate, token], 4.2).token, token);
  assert.equal(policy.cursorPair([event], [alternate], 4.2).token, null);
  assert.equal(policy.cursorPair([event], [token, {...token, eventIndex:18}], 4.2).token, null);
  assert.equal(policy.cursorPair([event], [token], 4.4).token, null);
});

test('public numbered notation prints archival Unicode and natural accidentals', () => {
  const examples = [
    ['♯4', '♯', '4', 0], ['♭7', '♭', '7', 0],
    ['natural3', '♮', '3', 0], ['natural4,', '♮', '4', -1],
    ['sharp6,', '♯', '6', -1], ['flat2', '♭', '2', 0],
    ["♮3'", '♮', '3', 1], ['♯♯5', '𝄪', '5', 0], ['bb2', '𝄫', '2', 0]
  ];
  for (const [token, acc, num, octave] of examples) {
    assert.deepEqual(notation.parse(token), {acc, num, octave});
  }
  const raw = fixture();
  const data = model.normalize(raw, fixtureSidecar(raw));
  const note = data.jianpu.measures[0].tokens.find(token => token.id === 'voice-1');
  note.token = 'natural4,';
  for (const width of widths) {
    const {html} = canvasScope(() => notation.render(data.jianpu, width, 1));
    assert.match(html, /class="jp-accidental"[^>]*>♮<\/text>/u);
  }
});

test('lower voice labels stay below preceding lyrics and above their own notes', () => {
  const raw=fixture(),data=model.normalize(raw,fixtureSidecar(raw));
  const rendered=canvasScope(()=>notation.render(data.jianpu,1280,1));
  const row=rendered.geometry.rows[0];
  const labels=[...rendered.html.matchAll(/<text x="[^"]+" y="([^"]+)" class="jp-lane-label"/g)].map(m=>Number(m[1]));
  assert.ok(labels.length>=2);
  const base=row.y+64+row.chordHeader+row.labelHeader;
  assert.ok(labels[0]>=row.y+30,'First label clears measure number');
  assert.ok(labels[1]>base+49+12,'Lower label clears previous lyric baseline');
  assert.ok(labels[1]<base+row.laneHeight-27,'Lower label clears its own octave marks');
});

test('section navigation uses the current or nearest recording occurrence', () => {
  const first = {time:10, endTime:14, jianpuSection:{firstMeasure:3, lastMeasure:6}};
  const repeat = {time:40, endTime:44, jianpuSection:{firstMeasure:5, lastMeasure:8}};
  const events = [first, repeat, {time:50, endTime:54}];
  assert.equal(policy.sectionAtMeasure(events, 5, 12), first);
  assert.equal(policy.sectionAtMeasure(events, 5, 30), repeat);
  assert.equal(policy.sectionAtMeasure(events, 3, 42), first);
  assert.equal(policy.sectionAtMeasure(events, 9, 42), null);
});

test('note references are bounded by existing matched sections and carry no seek target', () => {
  const data = fixture();
  const section = {time:2, endTime:4, jianpuSection:{firstMeasure:1, lastMeasure:1}};
  const note = {sourcePhysicalId:'voice-1', time:2.3, endTime:2.7};
  const sync = {precision:'score-section', duration:5, events:[section], noteReferences:[note]};
  const references = policy.sectionNoteReferences(data.jianpu, sync);
  assert.equal(references.length, 1);
  assert.equal(policy.eventAt(references, 2.4, true).id, 'voice-1');
  assert.equal(policy.eventAt(references, 2.7, true), null);
  assert.equal(references[0].seekAllowed, undefined);
  assert.deepEqual(sync.events, [section]);
  for (const invalid of [{sourcePhysicalId:'rest'}, {sourcePhysicalId:'unknown'}, {time:1.9}, {endTime:4.1}]) {
    assert.equal(policy.sectionNoteReferences(data.jianpu, {...sync, noteReferences:[{...note,...invalid}]}).length, 0);
  }
  assert.equal(policy.sectionNoteReferences(data.jianpu, {...sync, noteReferences:[note, note]}).length, 0);
});

test('overlapping harmony references use exact heads and keep the primary clock and seek data', () => {
  const data = fixture();
  const harmony = data.jianpu.tokens[2];
  const second = {...harmony, id:'voice-3', sourcePhysicalId:'voice-3', sourcePart:'harmony-2'};
  data.jianpu.tokens.push(second);
  const primary = data.sync.events[0];
  data.sync.events = [primary];
  const head = {page:1, x:.2, y:.5, width:.01, height:.02};
  data.presentation = {heads:{'voice-2':head, 'voice-3':{...head, y:.6}}};
  const row = {sourcePhysicalId:'voice-2', time:1.2, endTime:1.3};
  data.sync.harmonyReferences = [row, {...row, sourcePhysicalId:'voice-3'}];
  const before = JSON.stringify(data);
  const references = policy.harmonyReferences(data, [primary]);
  assert.deepEqual(Array.from(references, ref => ref.sourcePhysicalId), ['voice-2', 'voice-3']);
  assert.ok(references.every(ref => ref.primary === primary && ref.seekAllowed === undefined));
  assert.equal(references[0].head, head);
  assert.equal(JSON.stringify(data), before);
  for (const invalid of [{sourcePhysicalId:'voice-1'}, {sourcePhysicalId:'unknown'}, {time:.9}, {endTime:1.6}]) {
    data.sync.harmonyReferences = [{...row, ...invalid}];
    assert.equal(policy.harmonyReferences(data, [primary]).length, 0);
  }
  data.sync.harmonyReferences = [row, row];
  assert.equal(policy.harmonyReferences(data, [primary]).length, 0);
  data.sync.harmonyReferences = [row];
  assert.equal(policy.harmonyReferences(data, [primary, {...primary, time:1.25}]).length, 0);
  assert.equal(policy.harmonyReferences(data, []).length, 0);
  head.y = 1;
  assert.equal(policy.harmonyReferences(data, [primary]).length, 0);
  head.y = .5;
  data.sync.precision = 'score-section';
  assert.equal(policy.harmonyReferences(data, [primary]).length, 0);
});

test('only matched Jianpu measure headers offer section navigation', () => {
  const raw = fixture(), data = model.normalize(raw, fixtureSidecar(raw));
  const measure = data.jianpu.measures[0];
  for (const token of measure.tokens) Object.assign(token, {time:null, sourceOnlyUntimed:true});
  const render = matches => canvasScope(() => notation.render(data.jianpu, 1280, 1, matches)).html;
  assert.match(render(new Set()), /1[^<]* · 未定位<\/text>/);
  const matched = render(new Set([1]));
  assert.match(matched, /data-section-measure="1" role="button" tabindex="0"/);
  assert.doesNotMatch(matched, /1[^<]* · 未定位<\/text>/);
  assert.doesNotMatch(matched, /data-time=/);
});

test('zero-beat source grace notes render before the matching voice without a playback target', () => {
  for (const reader of [model, publicModel]) {
    const raw = fixture();
    raw.jianpu.tokens.push({id:'ornament', sourcePhysicalId:'ornament', sourcePart:'lead', voice:'1', staff:'1',
      measure:1, beat:1, durationBeats:0, token:"b2'", pitch:'F5', isGrace:true, time:null});
    const data = reader.normalize(raw, fixtureSidecar(raw));
    const notes = data.jianpu.measures[0].tokens;
    assert.equal(notes.find(t => t.id === 'ornament').lane, notes.find(t => t.id === 'voice-1').lane);
    const {html, geometry} = canvasScope(() => notation.render(data.jianpu, 375));
    const grace = html.match(/<g class="jp-note jp-grace[^>]+>[\s\S]+?<\/g>/)?.[0];
    assert.match(grace, /data-id="ornament"/);
    assert.match(grace, /♭/);
    assert.match(grace, /<circle /);
    assert.doesNotMatch(grace, /data-time|tabindex/);
    assert.equal(geometry.rows[0].fragments[0].units.find(unit => unit.start === 1).graceWidth, 22);
  }
});

function canvasScope(run) {
  const previous = global.document;
  global.document = {createElement: tag => {
    assert.equal(tag, 'canvas', 'Pure renderer should only request font measurement');
    return {getContext: () => ({font:'', measureText: value => ({width:String(value).length * 8})})};
  }};
  try {return run();} finally {global.document = previous;}
}

function fixture() {
  const tokens = [
    {id:'rest', sourcePhysicalId:'rest', sourcePart:'lead', measure:1, beat:0,
      durationBeats:1, noteType:'quarter', token:'0', isRest:true, time:null,
      endTime:null, skipCursorHighlight:true, sourceOnlyUntimed:true, seekAllowed:false},
    {id:'voice-1', sourcePhysicalId:'voice-1', sourcePart:'lead', voice:'1', staff:'1',
      measure:1, beat:1, durationBeats:.5, token:"#3'", pitch:'G#5', degree:3,
      octave:1, localTonic:'E', lyric:'fam', syllabic:'begin', time:1,
      endTime:1.5, eventIndex:0, cursorPrimary:true, seekAllowed:true},
    {id:'voice-2', sourcePhysicalId:'voice-2', sourcePart:'harmony', voice:'1', staff:'1',
      measure:1, beat:1, durationBeats:.5, token:'6,', pitch:'C#4', degree:6,
      octave:-1, localTonic:'E', lyric:'Ah', time:1, endTime:1.5,
      eventIndex:1, cursorPrimary:false, seekAllowed:true},
    {id:'spoken', sourcePhysicalId:'spoken', sourcePart:'lead', voice:'1', staff:'1',
      measure:1, beat:2, durationBeats:1, token:'x', isUnpitched:true,
      sourceKind:'unpitched', lyric:'Hey', time:null, endTime:null,
      skipCursorHighlight:true, sourceOnlyUntimed:true, seekAllowed:false},
  ];
  return {
    song:{id:'fixture', charts:['/follow-media/charts/fixture.png'], acceptance:{sha256:'a'.repeat(64)}},
    jianpu:{canonicalSha256:'b'.repeat(64), tonic:'E', tokens,
      sourceParts:[{id:'lead', name:'Lead'}, {id:'harmony', name:'Harmony'}],
      measures:[{measure:1, beatsPerMeasure:4, timeSignature:'4/4', tokens}]},
    sync:{duration:4, events:[
      {eventIndex:0, sourcePhysicalId:'voice-1', originalSourceNoteId:'voice-1',
        partId:'lead', sourcePart:'lead', time:1, endTime:1.5, pitch:'G#5',
        cursorPrimary:true, measure:1, beatInMeasure:1,
        visual:{page:1, x:.2, y:.3, width:.01, height:.02, noteheadCenter:{x:.205,y:.31}}},
      {eventIndex:1, sourcePhysicalId:'voice-2', originalSourceNoteId:'voice-2',
        partId:'harmony', sourcePart:'harmony', time:1, endTime:1.5, pitch:'C#4',
        cursorPrimary:false, measure:1, beatInMeasure:1,
        visual:{page:1, x:.2, y:.5, width:.01, height:.02, noteheadCenter:{x:.205,y:.51}}},
    ]},
  };
}

function fixtureSidecar(payload) {
  return {schema:'unified-follow-display/v1', followId:payload.song.id,
    certificateSha256:payload.song.acceptance.sha256,
    canonicalSha256:payload.jianpu.canonicalSha256,
    physicalIds:payload.jianpu.tokens.map(sourceId), heads:{}, systems:[], printed:{}};
}

function preserveInventory(before, after) {
  assert.deepEqual(sorted(after.jianpu.tokens.map(sourceId)), sorted(before.jianpu.tokens.map(sourceId)),
    'Every physical source symbol must survive exactly once');
  const printedMeasures = [...new Set(before.jianpu.measures.map(m => m.measure ?? m.number))]
    .sort((a,b) => Number(a)-Number(b));
  assert.deepEqual(after.jianpu.measures.map(m => m.measure), printedMeasures,
    'Printed measures must be ordered once, with concurrent source parts combined');
  const source = new Map(before.jianpu.tokens.map(t => [sourceId(t), t]));
  for (const token of after.jianpu.tokens) {
    const original = source.get(sourceId(token));
    for (const key of ['pitch', 'sourcePart', 'voice', 'staff', 'durationBeats',
      'isRest', 'isUnpitched', 'localTonic', 'degree', 'octave', 'ties', 'slurs',
      'parentheses', 'sourceNotations', 'sourceLyrics']) {
      if (Object.hasOwn(original, key)) assert.deepEqual(token[key], original[key], `${id(token)} changed ${key}`);
    }
    if (original.isRest || original.isUnpitched || original.scoreOmitted) {
      if (!Number.isFinite(original.time)) assert(!Number.isFinite(token.time), `${id(token)} invented a playback time`);
      if (original.seekAllowed === false) assert.equal(token.seekAllowed, false, `${id(token)} became seekable`);
    }
  }
  const flattened = after.jianpu.measures.flatMap(m => m.tokens).map(sourceId);
  assert.deepEqual(sorted(flattened), sorted(after.jianpu.tokens.map(sourceId)),
    'The layout inventory must equal the physical inventory');
  assert.equal(after.sync.events.length, before.sync.events.length, 'Recording event inventory changed');
  for (let index = 0; index < before.sync.events.length; index++) {
    for (const field of ['time', 'endTime', 'eventIndex', 'pitch', 'sourceQuarter',
      'sourceQuarterEnd', 'isRest', 'isUnpitched', 'occurrenceId', 'visitId']) {
      if (Object.hasOwn(before.sync.events[index], field)) {
        assert.deepEqual(after.sync.events[index][field], before.sync.events[index][field],
          `Recording event ${index} changed ${field}`);
      }
    }
  }
}

function verifyRender(data, width, scale) {
  const before = JSON.stringify(data);
  const result = canvasScope(() => notation.render(data.jianpu, width, scale));
  assert.equal(JSON.stringify(data), before, 'Rendering must not alter source data');
  assert(!/(?:NaN|Infinity|undefined)/.test(result.html), 'Invalid SVG geometry or label');
  assert(!/>\?<\/text>/.test(result.html), 'Unknown numbered-notation glyph');
  const groups = [...result.html.matchAll(/<g\b[^>]*class="[^"]*\bjp-note\b[^"]*"[^>]*>/g)].map(m => m[0]);
  const rendered = new Set(groups.map(group => group.match(/\bdata-id="([^"]+)"/)?.[1]));
  const physical = new Set(groups.map(group => group.match(/\bdata-source-id="([^"]+)"/)?.[1]));
  for (const token of data.jianpu.tokens) {
    assert(rendered.has(escapes(id(token))), `${id(token)} disappeared at ${width}px / ${scale}`);
    assert(physical.has(escapes(sourceId(token))), `${sourceId(token)} lost physical identity at ${width}px / ${scale}`);
    if (token.seekAllowed === false ||
        ((token.isRest || token.isUnpitched || token.scoreOmitted) && !Number.isFinite(token.time))) {
      for (const group of groups.filter(g => g.includes(`data-id="${escapes(id(token))}"`))) {
        assert(!group.includes('data-time=') && !group.includes('tabindex='), `${id(token)} has a false seek target`);
      }
    }
  }
  const geometry = result.geometry;
  assert(Number.isFinite(geometry.width) && Number.isFinite(geometry.height) && geometry.height > 0);
  assert(geometry.width <= width + 1, 'Adaptive notation should fit the reading width');
  const rows = geometry.rows || [];
  for (const row of rows) {
    assert(Number.isFinite(row.y) && Number.isFinite(row.height) && row.height > 0);
    if (data.jianpu.sourceParts?.length > 1 && row.lanes > 1) {
      assert(row.labelHeader >= 20, 'Part labels need a separate band below measure headings');
    }
    for (const fragment of row.fragments || []) {
      assert(fragment.x >= -.01 && fragment.x + fragment.width <= geometry.width + .1,
        `Fragment exceeds viewport at ${width}px / ${scale}`);
      assert(fragment.end > fragment.start);
    }
  }
  return result;
}

test('normalization preserves physical music and separates simultaneous voices', () => {
  const source = fixture(), before = JSON.stringify(source);
  const normalized = model.normalize(source, fixtureSidecar(source));
  assert.equal(JSON.stringify(source), before, 'Normalization must not mutate API input');
  preserveInventory(source, normalized);
  const a = normalized.jianpu.tokens.find(t => t.id === 'voice-1');
  const b = normalized.jianpu.tokens.find(t => t.id === 'voice-2');
  assert.notEqual(a.lane, b.lane, 'Concurrent source parts cannot occupy one line');
  for (const width of widths) for (const scale of sizes) verifyRender(normalized, width, scale);
});

test('part-fragmented measure arrays merge into one ordered score without dropping concurrent symbols', () => {
  const source = fixture(), first = source.jianpu.tokens;
  const later = {...first[1], id:'later', sourcePhysicalId:'later', measure:2,
    beat:0, time:null, endTime:null, eventIndex:null, sourceOnlyUntimed:true,
    skipCursorHighlight:true, seekAllowed:false};
  source.jianpu.tokens = [...first, later];
  source.jianpu.measures = [
    {measure:2, beatsPerMeasure:4, timeSignature:'4/4', tokens:[later]},
    {measure:1, beatsPerMeasure:4, timeSignature:'4/4', tokens:first.filter(t => t.sourcePart === 'lead')},
    {measure:1, beatsPerMeasure:4, timeSignature:'4/4', tokens:first.filter(t => t.sourcePart === 'harmony')},
  ];
  const before = JSON.stringify(source);
  const normalized = model.normalize(source, fixtureSidecar(source));
  assert.equal(JSON.stringify(source), before, 'Fragment merging must be a display projection only');
  preserveInventory(source, normalized);
  assert.deepEqual(normalized.jianpu.measures.map(m => m.measure), [1,2]);
  assert.equal(normalized.jianpu.measures[0].tokens.length, 4);
  assert.equal(normalized.jianpu.measures[1].tokens.length, 1);
  const lead = normalized.jianpu.tokens.find(t => t.id === 'voice-1');
  const harmony = normalized.jianpu.tokens.find(t => t.id === 'voice-2');
  assert.notEqual(lead.lane, harmony.lane);
  verifyRender(normalized, 375, 1.3);
});

test('unpitched symbols remain readable without numeric placeholder or false pitch', () => {
  const source = fixture(), normalized = model.normalize(source, fixtureSidecar(source));
  const output = verifyRender(normalized, 375, 1).html;
  assert(output.includes('×') || output.includes('&#215;'), 'Unpitched source head should remain a cross');
  const spoken = normalized.jianpu.tokens.find(t => t.id === 'spoken');
  assert(!spoken.pitch, 'Unpitched source must not acquire a pitch');
});

test('a circled-cross source notehead keeps its distinction from a plain spoken cross', () => {
  const source = fixture();
  source.jianpu.tokens.find(t => t.id === 'spoken').noteheadShape = 'circle-x';
  const normalized = model.normalize(source, fixtureSidecar(source));
  assert.equal(normalized.jianpu.tokens.find(t => t.id === 'spoken').token, '⊗');
  assert(verifyRender(normalized, 375, 1).html.includes('⊗'));
});

test('a printed rhythm slash stays unpitched and renders as a slash', () => {
  const source = fixture();
  source.jianpu.tokens.find(t => t.id === 'spoken').noteheadShape = 'slash';
  for (const reader of [model, publicModel]) {
    const normalized = reader.normalize(source, fixtureSidecar(source));
    const slash = normalized.jianpu.tokens.find(t => t.id === 'spoken');
    assert.equal(slash.token, '/');
    assert(!slash.pitch);
    assert.match(verifyRender(normalized, 375, 1).html, />\/<\/text>/);
  }
});

test('a measured hollow diamond renders separately from a rhythm slash', () => {
  const source = fixture();
  const rhythm = source.jianpu.tokens.find(t => t.id === 'spoken');
  Object.assign(rhythm, {noteheadShape:'slash', sourceNoteheadShape:'hollow-diamond'});
  for (const reader of [model, publicModel]) {
    const normalized = reader.normalize(source, fixtureSidecar(source));
    const diamond = normalized.jianpu.tokens.find(t => t.id === 'spoken');
    assert.equal(diamond.token, '◇');
    assert(!diamond.pitch);
    assert.match(verifyRender(normalized, 375, 1).html, />◇<\/text>/);
  }
});

test('local key headings include a later return to the original tonic', () => {
  const source = fixture(), original = source.jianpu.tokens.find(t => t.id === 'voice-1');
  const second = {...original, id:'key-2', sourcePhysicalId:'key-2', measure:2, beat:0,
    localTonic:'G', time:null, endTime:null, eventIndex:null, skipCursorHighlight:true, seekAllowed:false};
  const third = {...second, id:'key-3', sourcePhysicalId:'key-3', measure:3, localTonic:'E'};
  source.jianpu.tokens.push(second, third);
  source.jianpu.measures.push({measure:2, beatsPerMeasure:4, timeSignature:'4/4', tokens:[second]},
    {measure:3, beatsPerMeasure:4, timeSignature:'4/4', tokens:[third]});
  const normalized = model.normalize(source, fixtureSidecar(source));
  const html = verifyRender(normalized, 1280, 1).html;
  assert(html.includes('2 · 1=G'), 'New tonic missing at the printed change');
  assert(html.includes('3 · 1=E'), 'Returning to the original tonic must not suppress the change label');
});

test('printed and unlocated source harmonies stay visible without colliding at one default beat', () => {
  const source = fixture();
  source.jianpu.sourcePrintedChords = [{measure:1, beatInMeasure:1, label:'Am7'}];
  source.jianpu.sourceUntimedHarmonies = {schema:'source-untimed-harmonies/v1', verified:true,
    recordingSchedule:false, rows:[{measure:1, text:'D♭', sourceBeat:null, recordingTime:null},
      {measure:1, text:'A♭', sourceBeat:null, recordingTime:null}]};
  const before = JSON.stringify(source);
  const normalized = model.normalize(source, fixtureSidecar(source));
  assert.equal(JSON.stringify(source), before);
  const html = verifyRender(normalized, 375, 1).html;
  for (const label of ['Am7','D♭','A♭']) assert(html.includes(label), `Printed harmony ${label} disappeared`);
  const headings = [...html.matchAll(/<text\b([^>]*class="jp-chord"[^>]*)>([^<]*)<\/text>/g)];
  const positions = headings.map(([,attrs]) => JSON.stringify([
    attrs.match(/\bx="([^"]+)"/)?.[1], attrs.match(/\by="([^"]+)"/)?.[1]]));
  assert.equal(new Set(positions).size, positions.length, 'Unlocated harmonies were overprinted at one default coordinate');
  assert(source.jianpu.sourceUntimedHarmonies.rows.every(h => h.sourceBeat === null && h.recordingTime === null));
});

test('an explicitly non-seekable timed pitch can follow automatically without becoming a click target', () => {
  const source = fixture();
  source.jianpu.tokens.find(t => t.id === 'voice-1').seekAllowed = false;
  source.sync.events[0].seekAllowed = false;
  const normalized = model.normalize(source, fixtureSidecar(source));
  verifyRender(normalized, 375, 1);
  assert.equal(policy.tokenAtSource(normalized.jianpu, normalized.sync, 'voice-1', 1), null);
  assert.equal(policy.manualCursor(normalized.sync, normalized.jianpu, 0), null);
  assert(!policy.seekableEvents(normalized.sync).some(e => e.eventIndex === 0));
  assert(policy.playbackTokens(normalized.jianpu, normalized.sync).some(t => t.id === 'voice-1'),
    'Read-only click permission must not erase an existing automatic reading coordinate');
});

test('display sidecars cannot silently attach to another score or certificate', () => {
  const source = fixture();
  for (const change of [
    {followId:'other-song'}, {canonicalSha256:'c'.repeat(64)},
    {certificateSha256:'d'.repeat(64)}, {physicalIds:['different-head']},
    {physicalIds:source.jianpu.tokens.map(sourceId).reverse()}, {schema:'unapproved-display/v0'},
  ]) {
    assert.throws(() => model.normalize(source, {...fixtureSidecar(source), ...change}),
      'Stale display geometry must be rejected before painting');
  }
});

function loaderWith(fetch) {
  const context = {module:{exports:{}}, fetch};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'web/follow/unified/model.js'), 'utf8'), context);
  return context.module.exports;
}

test('unknown recording IDs are rejected before requesting any API or asset', async () => {
  let calls = 0;
  const loader = loaderWith(async () => {calls++; throw Error('Unexpected network request');});
  for (const song of ['../fixture', 'Fixture', 'fixture?evil=1', 'https://other.invalid']) {
    await assert.rejects(loader.load(song), /Invalid recording/);
  }
  assert.equal(calls, 0);
});

test('loader can use required admitted API view but never turns an API rejection into cached data', async () => {
  const payload = fixture(), calls = [];
  const loader = loaderWith(async url => {
    calls.push(url);
    if (url === '/api/follow/demo?song=fixture') return {ok:false, status:409};
    if (url === '/api/follow/demo?song=fixture&view=source-tempo-beats-v1') {
      return {ok:true, json:async () => payload};
    }
    if (url === '/follow/layouts/fixture.json?v=20261027-1') {
      return {ok:true, json:async () => fixtureSidecar(payload)};
    }
    throw Error('Unexpected URL: ' + url);
  });
  const data = await loader.load('fixture');
  assert.equal(data.song.id, 'fixture');
  assert.equal(calls.length, 3);
  for (const status of [404, 403, 503]) {
    let rejectedCalls = 0;
    const rejected = loaderWith(async () => {rejectedCalls++; return {ok:false, status};});
    await assert.rejects(rejected.load('fixture'), /Score unavailable/);
    assert.equal(rejectedCalls, 1, `Status ${status} must not fall back to cached musical data`);
  }
});

test('a missing or stale sidecar fails after the admitted response instead of painting mismatched coordinates', async () => {
  const payload = fixture();
  for (const layout of [null, {...fixtureSidecar(payload), canonicalSha256:'c'.repeat(64)}]) {
    const loader = loaderWith(async url => url.startsWith('/api/') ?
      {ok:true, json:async () => payload} : {ok:!!layout, json:async () => layout});
    await assert.rejects(loader.load('fixture'), layout ? /stale/ : /unavailable/);
  }
});

if (!payloadRoot) {
  test('actual admitted inventory matrix requires explicit private cache path', {skip:true}, () => {});
} else {
  const files = fs.readdirSync(payloadRoot).filter(name => {
    if (!name.endsWith('.json')) return false;
    const value = read(path.join(payloadRoot, name));
    return !!value.song?.id && Array.isArray(value.jianpu?.tokens) && Array.isArray(value.sync?.events);
  }).sort();
  test('release matrix covers the complete admitted 74-song inventory', () => assert.equal(files.length, 74));
  for (const filename of files) {
    test(`${filename}: unchanged musical inventory and 8 adaptive layouts`, () => {
      const original = read(path.join(payloadRoot, filename)), before = JSON.stringify(original);
      const layout = read(path.join(sidecarRoot, filename));
      const normalized = model.normalize(original, layout);
      assert.equal(JSON.stringify(original), before, 'API input must remain unchanged');
      preserveInventory(original, normalized);
      assert.equal(normalized.song.charts.length, original.song.charts.length, 'Original full-page inventory changed');
      assert.deepEqual(normalized.song.charts, original.song.charts, 'Original full-page identity changed');
      for (const event of normalized.sync.events) {
        if (!Number.isFinite(event.time) || event.isRest || event.isUnpitched) continue;
        const visual = event.visual;
        assert(visual, `Recording event ${event.eventIndex} lost original-page geometry`);
        assert(Number.isInteger(visual.page) && visual.page >= 1 && visual.page <= normalized.song.charts.length,
          `Recording event ${event.eventIndex} selects a missing original page`);
        for (const field of ['x', 'y', 'width', 'height']) assert(Number.isFinite(visual[field]),
          `Recording event ${event.eventIndex} has invalid ${field}`);
        assert(visual.width > 0 && visual.height > 0);
      }
      for (const width of widths) for (const scale of sizes) verifyRender(normalized, width, scale);
    });
  }
  test('actual Let It Rain repeats retain click permissions and resolve allowed visits at their own recording times', () => {
    const filename = 'let-it-rain-faffe177.json';
    const normalized = model.normalize(read(path.join(payloadRoot, filename)), read(path.join(sidecarRoot, filename)));
    const events = normalized.sync.events || [], groups = new Map();
    for (const event of events) {
      const key = sourceId(event);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(event);
    }
    const repeated = [...groups].filter(([, rows]) => rows.length > 1);
    assert(repeated.length > 0, 'Actual repeat source must have multiple recording visits');
    for (const [key, visits] of repeated) {
      const printed = normalized.jianpu.tokens.find(t => sourceId(t) === key);
      assert(printed, `Repeat source ${key} has no printed symbol`);
      for (const visit of visits) {
        if (visit.isRest || visit.isUnpitched || !Number.isFinite(visit.time)) continue;
        const selected = policy.tokenAtSource(normalized.jianpu, normalized.sync, id(printed), visit.time);
        if (printed.seekAllowed === false || visit.seekAllowed === false) {
          assert.equal(selected, null, `${key} acquired a forbidden repeat seek target`);
          continue;
        }
        assert(selected, `${key} has no seek target for visit ${visit.occurrenceId}`);
        assert.equal(selected.time, visit.time, `Wrong repeat visit for ${key}`);
        assert.equal(selected.eventIndex, visit.eventIndex, `Wrong recording event for ${key}`);
      }
    }
  });

  test('actual One More Day retains four parenthesized heads, 31 extender chains and two non-note annotations', () => {
    const filename = 'one-more-day-59bdb131.json';
    const original = read(path.join(payloadRoot, filename)), before = JSON.stringify(original);
    const layout = read(path.join(sidecarRoot, filename));
    const normalized = model.normalize(original, layout);
    const printed = layout.printed;
    assert.equal(printed.parentheses.length, 4);
    assert.equal(printed.extenderChains.length, 31);
    assert.equal(printed.annotations.length, 2);
    assert.deepEqual(normalized.jianpu.displayExtenderChains, printed.extenderChains);
    const tokenMap = new Map(normalized.jianpu.tokens.map(t => [sourceId(t), t]));
    const html = verifyRender(normalized, 1280, 1).html;
    const noteGroups = [...html.matchAll(/<g\b[^>]*class="[^"]*\bjp-note\b[^>]*>[\s\S]*?<\/g>/g)].map(m => m[0]);
    for (const key of printed.parentheses) {
      assert.equal(tokenMap.get(key)?.parentheses, true, `${key} lost original parentheses`);
      const drawn = noteGroups.filter(group => group.includes(`data-source-id="${escapes(key)}"`));
      assert(drawn.length > 0 && drawn.every(group => group.includes('jp-source-parenthesis')),
        `${key} did not draw original parentheses around the head`);
    }
    for (const annotation of printed.annotations) {
      assert(normalized.jianpu.displayDirections.some(d => d.sourcePart === annotation.sourcePart &&
        d.measure === annotation.measure && d.label === annotation.literalText), 'Non-note source text lost its part or measure');
      assert(!tokenMap.has(annotation.id), 'Printed performance text must not become a pitched source token');
    }
    const annotationLabel = printed.annotations[0].literalText;
    const annotations = [...html.matchAll(/<text\b[^>]*class="jp-direction"[^>]*>([^<]*)<\/text>/g)]
      .filter(([, text]) => text === escapes(annotationLabel));
    assert.equal(annotations.length, 2, 'Both original parts must retain the non-note annotation');
    // Compare each complete literal chain with its absence, so a silently dropped
    // chain cannot pass just because unrelated per-note extenders are still drawn.
    const baseline = structuredClone(normalized.jianpu);
    baseline.displayExtenderChains = [];
    const count = value => (value.match(/class="jp-source-extender"/g) || []).length;
    for (const width of widths) {
      const without = canvasScope(() => notation.render(baseline, width, 1)).html;
      for (const chain of printed.extenderChains) {
        for (const key of [...(chain.anchorSourcePhysicalIds || [chain.anchorSourcePhysicalId]), ...chain.continuationSourcePhysicalIds]) {
          assert(tokenMap.has(key), `${chain.id} references an absent physical symbol`);
        }
        const withChain = canvasScope(() => notation.render({...baseline, displayExtenderChains:[chain]}, width, 1)).html;
        assert(count(withChain) > count(without), `${chain.id} lost its spanning lyric extender at ${width}px`);
      }
    }
    assert.equal(JSON.stringify(original), before, 'Printed annotations must remain a display-only projection');
  });

  test('actual SATB keeps all eight breaths, printed directions and harmony labels', () => {
    const filename = 'behold-princess-twilight-sparkle-4dac5968.json';
    const original = read(path.join(payloadRoot, filename)), before = JSON.stringify(original);
    const normalized = model.normalize(original, read(path.join(sidecarRoot, filename)));
    const markup = original.jianpu.sourcePaperMarkup;
    assert.equal(markup.breathSourcePhysicalIds.length, 8);
    const tokens = new Map(normalized.jianpu.tokens.map(t => [sourceId(t), t]));
    const html = verifyRender(normalized, 1280, 1).html;
    const groups = [...html.matchAll(/<g\b[^>]*class="[^"]*\bjp-note\b[^>]*>[\s\S]*?<\/g>/g)].map(m => m[0]);
    for (const key of markup.breathSourcePhysicalIds) {
      assert.equal(tokens.get(key)?.displayBreath, true, `${key} lost its printed breath`);
      assert(groups.some(group => group.includes(`data-source-id="${escapes(key)}"`) && group.includes('，')),
        `${key} did not display its breath mark`);
    }
    for (const label of ['♩ = 144', 'rit.', 'mp', 'A tempo', '渐弱', 'f']) {
      assert(normalized.jianpu.displayDirections.some(d => d.label === label), `Direction ${label} disappeared`);
      assert(html.includes(escapes(label)), `Direction ${label} was not rendered`);
    }
    for (const harmony of markup.harmonies) {
      const label = harmony.label || harmony.text || harmony.chord;
      if (label) assert(html.includes(escapes(label)), `SATB harmony ${label} disappeared`);
    }
    assert.equal(JSON.stringify(original), before, 'SATB display must not rewrite API source data');
  });
}
