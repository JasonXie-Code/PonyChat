const GEMMA_MODEL = 'gemma4-12b-hauhau-balanced'
const STAGE_LABELS = {
  GEMMA_RENDER_REQUEST: '12B 写作请求',
  GEMMA_RENDER_RESULT: '12B 写作结果',
  NORMAL_AGENT_AUTONOMOUS_TRACE: '最终回复总览',
  NORMAL_AGENT_FAILED_USAGE: '回复生成失败',
  AGENT_RUN_REQUEST: 'Harness 执行请求',
  AGENT_RUN_RESPONSE: 'Harness 执行结果',
  AGENT_EXECUTION_END: 'Harness 执行结束',
  AGENT_PERSIST_RESULT: '回复保存结果',
}

function eventData(log) {
  return log.raw?.data ?? log.response ?? {}
}

function eventStage(log) {
  const stage = log.stage || log.raw?.stage
  if (stage) return stage
  const kind = eventData(log).kind
  if (kind === 'gemma_render_request') return 'GEMMA_RENDER_REQUEST'
  if (kind === 'gemma_render_result') return 'GEMMA_RENDER_RESULT'
  return ''
}

function modelLabel(model) {
  return model === GEMMA_MODEL ? 'Gemma 4 12B' : model || ''
}

function logScope(log, stage) {
  const data = eventData(log)
  const params = log.raw?.params
  const trace = log.traceId || params?.trace_id || ''
  if (trace.startsWith('post_reply:') || params?.post_reply_job_id || params?.phase === 'post_reply_state' || data.phase === 'post_reply_state') {
    return '回复后状态更新'
  }
  if (['background', 'background_memory'].includes(params?.phase) || log.mode === 'agent_memory') {
    return '后台任务'
  }
  if (stage.startsWith('GEMMA_RENDER_') || stage.startsWith('NORMAL_AGENT_')) return '前台对话'
  return ''
}

export function describeConversationLog(log) {
  const stage = eventStage(log)
  const data = eventData(log)
  const request = stage === 'GEMMA_RENDER_REQUEST'
  const result = stage === 'GEMMA_RENDER_RESULT'
  const model = request || result ? data.model || GEMMA_MODEL : log.model
  const scope = logScope(log, stage)
  const label = STAGE_LABELS[stage]
  return {
    stage,
    label: label || stage,
    listLabel: [label, scope].filter(Boolean).join(' · '),
    scope,
    model,
    modelLabel: modelLabel(model),
    status: request ? data.status || 'dispatching' : log.status,
  }
}

export function describeConversationTrace(log) {
  const event = describeConversationLog(log)
  const data = eventData(log)
  if (event.stage === 'GEMMA_RENDER_REQUEST') {
    return { ...event, type: 'writer-request', attempt: data.attempt, input: data }
  }
  if (event.stage === 'GEMMA_RENDER_RESULT') {
    return {
      ...event, type: 'writer-result', attempt: data.attempt, finishReason: data.finish_reason,
      rawOutput: data.raw_output, error: data.error,
    }
  }
  if (event.stage === 'NORMAL_AGENT_AUTONOMOUS_TRACE' && data.reply_envelope) {
    const renderer = data.reply_renderer || {}
    let source = ''
    if (renderer.status === 'rendered') source = modelLabel(renderer.model || GEMMA_MODEL)
    if (renderer.status === 'agent_fallback') source = 'Harness 回退'
    if (renderer.status === 'disabled' && data.prompt_skills?.reply_composer === 'agent') source = 'Harness 直接生成'
    const bubbles = Array.isArray(data.reply_envelope.bubbles) ? data.reply_envelope.bubbles : []
    return { ...event, type: 'final', source, renderer, bubbles }
  }
  return event.scope ? { ...event, type: 'scope' } : null
}
