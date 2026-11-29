<template>
  <section v-if="trace" class="trace-details">
    <header>
      <h3>{{ trace.type === 'final' ? '最终回复' : trace.type === 'scope' ? trace.scope : trace.label }}</h3>
      <button v-if="detail.traceId" type="button" class="btn btn-sm btn-ghost" @click="$emit('trace', detail.traceId)">查看同一链路</button>
    </header>

    <template v-if="trace.type === 'writer-request'">
      <p v-if="trace.attempt != null">第 {{ trace.attempt }} 次写作请求</p>
      <h4>语义包</h4>
      <LogValue v-if="trace.input.semantic_packet != null" :value="trace.input.semantic_packet" />
      <p v-else>此记录未保存语义包。</p>
      <template v-for="[key, name] in writerFields" :key="key">
        <LogValue v-if="trace.input[key] != null" :value="trace.input[key]" collapsible :label="name" />
      </template>
    </template>

    <template v-else-if="trace.type === 'writer-result'">
      <p v-if="trace.attempt != null">第 {{ trace.attempt }} 次写作结果</p>
      <p v-if="trace.error" class="trace-error">
        {{ [trace.error.phase, trace.error.reason].filter(Boolean).join(' · ') || '写作失败' }}
      </p>
      <LogValue v-if="trace.error?.detail" :value="trace.error.detail" />
      <p v-if="trace.finishReason">模型结束原因 {{ trace.finishReason }}</p>
      <h4>模型原始输出</h4>
      <LogValue v-if="typeof trace.rawOutput === 'string'" :value="trace.rawOutput" />
      <p v-else>此记录未保存模型输出。</p>
    </template>

    <template v-else-if="trace.type === 'final'">
      <p v-if="trace.source">生成来源 · {{ trace.source }}</p>
      <p v-if="trace.renderer.status === 'no_text'">本轮没有文本回复。</p>
      <p v-if="trace.renderer.error_type" class="trace-error">12B 写作失败 · {{ trace.renderer.error_type }}</p>
      <p v-if="trace.renderer.attempts != null || trace.renderer.elapsed_ms != null">
        <span v-if="trace.renderer.attempts != null">写作尝试 {{ trace.renderer.attempts }} 次</span>
        <span v-if="trace.renderer.elapsed_ms != null">写作用时 {{ trace.renderer.elapsed_ms }} ms</span>
      </p>
      <template v-for="(bubble, index) in trace.bubbles" :key="index">
        <template v-if="Array.isArray(bubble.parts) && bubble.parts.length">
          <h4>第 {{ index + 1 }} 条消息</h4>
          <LogValue v-for="(part, partIndex) in bubble.parts" :key="partIndex" :value="part.text ?? part" />
        </template>
      </template>
    </template>

    <p v-else-if="trace.scope === '回复后状态更新'">回复生成结束后运行，用于更新状态和记忆。</p>
  </section>
</template>

<script setup>
import LogValue from './LogValue.vue'

defineProps({ detail: { type: Object, required: true }, trace: Object })
defineEmits(['trace'])

const writerFields = [
  ['required', '必传事实'],
  ['optional', '可选素材'],
  ['delivery', '交付信息'],
  ['reply_constraints', '回复约束'],
  ['reply_language', '回复语言'],
  ['system_instruction_type', '系统指令类型'],
  ['shortcut_instructions', '系统指令'],
  ['system_prompt', '12B 写作提示词'],
]
</script>

<style scoped>
.trace-details { padding: 0.65rem; border: 1px solid rgba(148, 163, 184, 0.16); border-radius: 8px; }
header { display: flex; align-items: center; justify-content: space-between; gap: 0.65rem; }
h3 { margin: 0; font-size: 0.9rem; }
h4, p { margin: 0.6rem 0 0.2rem; font-size: 0.78rem; overflow-wrap: anywhere; }
p span + span { margin-left: 0.7rem; }
.trace-error { color: #fca5a5; }
</style>
