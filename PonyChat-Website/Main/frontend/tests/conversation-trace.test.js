import assert from 'node:assert/strict'
import test from 'node:test'
import { describeConversationLog, describeConversationTrace } from '../src/views/admin/sections/conversationTrace.js'

const model = 'gemma4-12b-hauhau-balanced'

test('writer request overrides the misleading Harness model and indexed success status', () => {
  const row = { stage: 'GEMMA_RENDER_REQUEST', model: 'deepseek-v4-pro', status: 'success' }
  const listed = describeConversationLog(row)
  assert.equal(listed.modelLabel, 'Gemma 4 12B')
  assert.equal(listed.status, 'dispatching')
  const data = {
    model, status: 'dispatching', attempt: 2, semantic_packet: { intent: '继续话题' },
    required: [], optional: { preferred: ['一个轻巧的联想'], allowed: [] },
  }
  const detail = describeConversationTrace({ ...row, raw: { data } })
  assert.equal(detail.type, 'writer-request')
  assert.equal(detail.attempt, 2)
  assert.equal(detail.input, data)
})

test('writing errors retain the raw candidate and distinguish the attempt from the final reply', () => {
  const error = { phase: 'semantic_constraints', reason: 'missing_verbatim', detail: '缺少数字 93' }
  const detail = describeConversationTrace({ model: 'deepseek-v4-pro', status: 'error', response: {
    kind: 'gemma_render_result', model, attempt: 1, finish_reason: 'stop', raw_output: '等等。\n\n我再看看。', error,
  } })
  assert.equal(detail.stage, 'GEMMA_RENDER_RESULT')
  assert.equal(detail.modelLabel, 'Gemma 4 12B')
  assert.equal(detail.type, 'writer-result')
  assert.equal(detail.attempt, 1)
  assert.equal(detail.rawOutput, '等等。\n\n我再看看。')
  assert.equal(detail.error, error)
  assert.equal(detail.source, undefined)
})

test('only the foreground summary can identify an accepted Gemma reply or Harness fallback', () => {
  const row = { stage: 'NORMAL_AGENT_AUTONOMOUS_TRACE', model: 'deepseek-v4-pro' }
  const bubbles = [{ index: 1, type: 'text', parts: [{ kind: 'speech', text: '在这儿。' }] }]
  const trace = (renderer, promptSkills) => describeConversationTrace({ ...row, raw: { data: {
    reply_renderer: renderer, reply_envelope: { bubbles }, prompt_skills: promptSkills,
  } } })
  const rendered = trace({ status: 'rendered', model, attempts: 2, elapsed_ms: 9606 })
  assert.equal(rendered.source, 'Gemma 4 12B')
  assert.equal(rendered.renderer.attempts, 2)
  assert.equal(rendered.bubbles, bubbles)
  assert.equal(trace({ status: 'agent_fallback', model }).source, 'Harness 回退')
  assert.equal(trace({ status: 'disabled' }, { reply_composer: 'agent' }).source, 'Harness 直接生成')
  assert.equal(trace({ status: 'no_text' }, { reply_composer: 'agent' }).source, '')
  assert.equal(trace(undefined).source, '')
})

test('post-reply and other background work do not masquerade as user-visible reply generation', () => {
  const row = { stage: 'AGENT_RUN_RESPONSE', model: 'deepseek-v4-pro', status: 'success' }
  assert.equal(describeConversationLog({ ...row, traceId: 'post_reply:fixture' }).scope, '回复后状态更新')
  const detail = describeConversationTrace({ ...row, raw: { params: { phase: 'background_memory' }, data: {} } })
  assert.equal(detail.type, 'scope')
  assert.equal(detail.scope, '后台任务')
  assert.equal(detail.modelLabel, row.model)
  assert.equal(describeConversationTrace(row), null)
  assert.equal(describeConversationTrace({ stage: 'STAGE2_RESPONSE', model: 'legacy' }), null)
})
