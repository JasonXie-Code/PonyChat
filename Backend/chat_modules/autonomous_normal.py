"""One real Harness agent owns retrieval, reply generation and staged memory writes."""
from __future__ import annotations
from .Prompts import AUTONOMOUS_NORMAL_TEXT, TURN_TASK_POLICY

from .Prompts import (
    AGENT_LANGUAGE_STYLE_GUIDANCE, COGNITION_CORE, EMOJI_REPLY_POLICY, SKILL_CALL_CHECKS, WORKFLOW_GENERATION,
)

import asyncio
import json
import logging
import math
import re
import sqlite3
import time
from datetime import datetime, timezone
from typing import Any

from .harness_runtime import HarnessTool, HarnessToolValidationError, run_harness_turn
from .normal_agent import NormalAgentError
from .normal_reply_count import requested_reply_count, requested_single_sentence
from .system_instructions import (
    DESCRIPTION_TARGETS, SYSTEM_INSTRUCTION_POLICY, current_system_instruction, description_self_reference,
    description_user_reference,
    system_instruction_model_task,
)
from .expression_context import build_expression_context, sticker_reaction_task
from .reply_expressions import ReplyExpressions
from .reply_repetition_context import build_reply_repetition_context
from .history_rounds import recent_round_messages
from .autonomous_contracts import user_batch, explicit_search, delivery_metadata
from .autonomous_behavior_policy import continuity
from .autonomous_reply import OUTPUT_CONTRACT, PRESERVE_REPLY_TEXT, reply_envelope as _validate_reply_envelope
from .character_reply_prompt import DEFAULT_CHARACTER_REPLY_STYLE_PROMPT
from .reply_json import close_complete_json
from .memory_content import contains_expression_directive, only_expression_directive
from .memory_importance import IMPORTANCE_SCHEMA, require_importance
from .autonomous_delivery import delivery_state, keep_text_delivery
from .semantic_reply_plan import normalize_semantic_plan
from .slow_reply import (
    FACT_RETRIEVAL_GUIDANCE, FACT_RETRIEVAL_TOOLS, RETRIEVAL_TOOLS,
    WORKING_REPLY_FIELD, WORKING_REPLY_GUIDANCE, working_reply_text,
)
from .semantic_reply_renderer import MODEL as REPLY_RENDERER_MODEL, RENDERER_CONFIG_KEY, PLAN_CONTRACT
from .semantic_reply_renderer import (
    THOUGHT_PERSPECTIVE_FEEDBACK, SemanticRenderError, _profile_character_name,
    reply_constraint_violation, reply_emoji_constraints, render_semantic_reply,
    sanitize_unrequested_self_verbatim, staged_media_reply_issue, thought_antecedent_names,
    thought_perspective_issue,
)
from .semantic_delivery import (
    ATTACHMENT_RECEIPT_FEEDBACK, reanchor_semantic_delivery, reconcile_media_plan, semantic_delivery_attachments,
)


# Mixed expression paths can require several serial skill reads under load.
# Delivery has its own window after exploration closes.
NORMAL_EXPLORATION_LIMIT_SECONDS = 60.0
NORMAL_TOTAL_LIMIT_SECONDS = 180.0
NORMAL_MODEL_CALL_LIMIT_SECONDS = 60.0
NORMAL_TOOL_TIME_LIMIT_SECONDS = NORMAL_EXPLORATION_LIMIT_SECONDS
NORMAL_TOOL_CALL_LIMIT = None
NORMAL_DELIVERY_REASONING_EFFORT = 'low'
NORMAL_DELIVERY_MAX_TOKENS = 8192


class NormalAgentDeadlineError(NormalAgentError):
    retryable = False


_RELATIONSHIP_CORE_KEYS = (
    "relationship_stage",
    "character_intimacy_style",
    "requested_escalation",
    "user_pressure_level",
)
_ESTABLISHED_ROMANTIC_STAGES = frozenset({"flirting", "committed_partner", "intimate_partner"})


def _prompt_relationship_state(state) -> dict:
    """Build the cognitive-layer 4-field relationship state (override flags live on relationship_execution_contract)."""
    data = state if isinstance(state, dict) else {}
    return {key: data.get(key) for key in _RELATIONSHIP_CORE_KEYS}


_UNRESOLVED_EMOTION_RE = re.compile(
    r'失落|委屈|难过|伤心|生气|愤怒|恼火|介意|吃醋|嫉妒|焦虑|别扭|担心|不安|尴尬|赌气|'
    r'受伤|烦躁|冷淡|疏远|刺痛|不开心|不舒服|遗憾|心结|疙瘩|闷气|生闷气|闷闷不乐|余怒|'
    r'耿耿于怀|压抑|憋屈|失望|寒心|敷衍|被冷落|还没消气|没消气|没释怀|未释怀|未化解|'
    r'还在意|还在生气|还没缓过来|还没完全走出来|不想翻篇|不愿翻篇|不想装作没事|警惕|防备|抵触|抗拒|'
    r'恼怒|愧疚|自责|后悔|心寒|冷战|僵持|酸涩|心酸|郁闷|沮丧|低落|不悦|不满|不快|怨气|'
    r'\b(?:sad|hurt|upset|angry|annoyed|irritated|jealous|envious|disappointed|deflated|'
    r'anxious|worried|uneasy|unsettled|stung|bruised|slighted|guarded|defensive|cold|'
    r'distant|sulking|sulky|bitter|resentful|resentment|frustrated|lonely|conflicted|'
    r'awkward|regretful|guilty|betrayed|neglected|unforgiving|unresolved|lingering|'
    r'distressed|pained|offended|wounded|heartbroken|unhappy|uncomfortable)\b|'
    r'\blet down\b|reluctant to forgive|(?:unwilling|does not want|not ready) to (?:smooth|brush|pretend)|'
    r'no longer settled|keeping distance|cool distance',
    re.I,
)
_RESOLVED_EMOTION_RE = re.compile(
    r'(?<![没未不])(?:已释怀|已经释怀|彻底释怀|已经和好|和好了|完全消气|消气了|不再介意|不介意了|'
    r'彻底原谅|翻篇了|已经翻篇|不再难过|不再委屈|不再计较|已经安心)|'
    r'\b(?:resolved|forgiven|made up|smoothed over|let it go|moved past|'
    r'no longer upset|no longer hurt|no longer angry|all better now)\b',
    re.I,
)
_LINGERING_NEGATION_RE = re.compile(
    r'还没.{0,5}(?:消气|释怀|原谅|缓过来|和好|走出来)|没.{0,3}(?:消气|释怀|原谅|翻篇)|'
    r'未(?:释怀|化解)|不想.{0,4}(?:翻篇|装作没事|原谅)|不愿.{0,4}(?:翻篇|原谅)|'
    r'still\s+(?:feels?\s+)?(?:stung|hurt|upset|angry|unsettled|guarded|bothered|let down|deflated|disappointed)|'
    r'no longer settled|(?:unwilling|does not want|not ready) to (?:smooth|brush|pretend)',
    re.I,
)


def is_unresolved_emotional_state(emotion: str, inner_stance: str = "") -> bool:
    """Return True only when emotion/inner_stance indicates lingering negative or unsettled tension."""
    combined = f"{emotion or ''} {inner_stance or ''}".strip()
    if not combined:
        return False
    if _RESOLVED_EMOTION_RE.search(combined) and not _LINGERING_NEGATION_RE.search(combined):
        return False
    return bool(_UNRESOLVED_EMOTION_RE.search(combined))


def _extract_emotional_carryover_state(packet_state) -> dict | None:
    """Extract short-term emotional carryover fields from semantic_packet.state."""
    if not isinstance(packet_state, dict):
        return None
    emotion = str(packet_state.get("emotion") or "").strip()[:300]
    inner_stance = str(packet_state.get("inner_stance") or "").strip()[:180]
    if not emotion and not inner_stance:
        return None
    explicit_unresolved = packet_state.get("unresolved")
    if type(explicit_unresolved) is bool and explicit_unresolved is False:
        unresolved = False
    else:
        unresolved = is_unresolved_emotional_state(emotion, inner_stance)
    return {
        "emotion": emotion,
        "inner_stance": inner_stance,
        "unresolved": unresolved,
    }


def _relationship_execution_contract(decision) -> dict:
    """Turn the Agent's four relation fields into deterministic stage boundaries."""
    data = decision if isinstance(decision, dict) else {}
    stage = str(data.get("relationship_stage") or "uncertain").strip().lower()
    style = str(data.get("character_intimacy_style") or "balanced").strip().lower()
    escalation = str(data.get("requested_escalation") or "none").strip().lower()
    pressure = str(data.get("user_pressure_level") or "low").strip().lower()
    negative = {"broken_up", "in_conflict", "mutual_dislike", "hurtful_dynamic"}
    non_romantic = {"mentor_student", "trusted_companion", "family_like"}

    if pressure == "high":
        fixed_rule = AUTONOMOUS_NORMAL_TEXT['fixed_rule_1']
    elif stage in negative:
        fixed_rule = AUTONOMOUS_NORMAL_TEXT['fixed_rule_2']
    elif stage in non_romantic:
        fixed_rule = AUTONOMOUS_NORMAL_TEXT['fixed_rule_3']
    elif stage in {"new_contact", "uncertain"}:
        fixed_rule = AUTONOMOUS_NORMAL_TEXT['fixed_rule_4']
    elif stage == "familiar":
        fixed_rule = AUTONOMOUS_NORMAL_TEXT['fixed_rule_5']
    elif stage == "flirting":
        fixed_rule = (
            AUTONOMOUS_NORMAL_TEXT['fixed_rule_6']
        )
    elif stage in {"committed_partner", "intimate_partner"}:
        fixed_rule = (
            AUTONOMOUS_NORMAL_TEXT['fixed_rule_7']
        )
    else:
        stage = "uncertain"
        fixed_rule = AUTONOMOUS_NORMAL_TEXT['fixed_rule_8']
    contract = {
        "relationship_stage": stage,
        "character_intimacy_style": style,
        "requested_escalation": escalation,
        "user_pressure_level": pressure,
        "fixed_rule": fixed_rule,
        "agent_discretion": (
            AUTONOMOUS_NORMAL_TEXT['relationship_execution_contract_1']
        ),
    }
    if stage in _ESTABLISHED_ROMANTIC_STAGES:
        contract["authoritative_current_relationship"] = True
        contract["overrides_profile_single_status"] = True
    return contract




SYSTEM = '\n'.join((COGNITION_CORE, WORKFLOW_GENERATION, SKILL_CALL_CHECKS, EMOJI_REPLY_POLICY, TURN_TASK_POLICY))
NORMAL_RECENT_ROUNDS = 20


def visible_messages(messages) -> list[dict]:
    result, positions = [], {}
    for message in messages or []:
        if isinstance(message, dict):
            data = message
        elif hasattr(message, "model_dump"):
            data = message.model_dump(mode="json")
        else:
            continue
        raw_mid = str(data["message_id"]) if data.get("message_id") is not None else None
        if (data.get("isHidden") or data.get("is_hidden") or data.get("deleted_at") is not None
                or data.get("role") not in {"user", "assistant"}):
            # A later hidden/deleted snapshot must not leave an older visible
            # copy of that same raw message in the agent's prompt.
            if raw_mid and raw_mid in positions:
                result[positions[raw_mid]] = None
            continue
        item = {key: data[key] for key in (
            "role", "content", "message_id", "timestamp", "sequence_number", "speaker_name",
            "speaker_character_id", "quoted_message", "voice_state", "voice_delivery", "attachments",
            "reply_language", "voice_reply",
            "system_instruction",
        ) if data.get(key) is not None}
        mid = str(item["message_id"]) if item.get("message_id") is not None else None
        if mid:
            item["message_id"] = mid
        if mid and mid in positions:
            result[positions[mid]] = item
        else:
            if mid:
                positions[mid] = len(result)
            result.append(item)
    return [item for item in result if item is not None]


def reply_envelope(text: str, *, preserve_text: bool = False, source_quote: str | None = None) -> tuple[str, int]:
    try:
        return _validate_reply_envelope(text, preserve_text=preserve_text, source_quote=source_quote)
    except ValueError as exc:
        raise NormalAgentError(str(exc)) from exc


def _explicit_memory_request(text: str) -> bool:
    """A narrow completion requirement for positive, explicit memory commands."""
    if re.search(r"(?:不要|别|不用|无需|不必|不需要|请勿).{0,8}(?:记住|记下|记一下|记录)", text):
        return False
    if re.search(r"(?:记住(?:我)?|记下来|记一下)(?:了|过)?(?:吗|么|没有)", text):
        return False
    return bool(re.search(r"请记住|记住我|记下来|记一下", text)) and not only_expression_directive(text)


async def _continuity_context(store, user_text: str, messages) -> dict:
    empty = {'continuity_memory_matches': [], 'continuity_history_matches': []}
    if store is None:
        return empty
    from .normal_delivery import pending_message_ids
    excluded = {str(row['message_id']) for row in messages if row.get('message_id')}
    excluded.update(pending_message_ids(store.username, store.character_id))
    try:
        return await store.continuity_context(user_text, excluded)
    except sqlite3.Error:
        logging.getLogger(__name__).warning('Could not read continuity evidence', exc_info=True)
        return empty


def _source_message_times(messages) -> dict[str, dict[str, str]]:
    """Derived UTC metadata; never replace or rewrite the original timestamp."""
    result = {}
    for message in messages:
        mid, value = message.get("message_id"), message.get("timestamp")
        if not mid or value is None or isinstance(value, bool):
            continue
        try:
            if isinstance(value, str) and not re.fullmatch(r"\d+(?:\.\d+)?", value):
                parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
                if parsed.tzinfo is None:
                    continue
            else:
                number = float(value)
                if not math.isfinite(number) or number < 0:
                    continue
                parsed = datetime.fromtimestamp(number / 1000 if number >= 1e11 else number, tz=timezone.utc)
            result[str(mid)] = {"occurred_at": parsed.astimezone(timezone.utc).isoformat(),
                                "meaning": AUTONOMOUS_NORMAL_TEXT['result_str_mid_1']}
        except (TypeError, ValueError, OverflowError, OSError):
            continue
    return result


_DEGRADED_KEEP_KEYS = (
    # Task and current request.
    "character_profile", "environment", "participants", "server_time", "memory_enabled", "response_style_guidance",
    "latest_user_message", "current_user_batch", "source_message_times", "saved_custom_preferences",
    "interaction_context", "reply_constraints", "required_bubble_count",
    # Necessary facts and the operations already executed.
    "verified_observations", "previous_attempt", "character_reference_evidence",
    "character_cognitive_meta", "recent_emotional_carryover",
    "current_scene", "relationship_state", "relationship_execution_contract",
    "relationship_context", "calendar_memory", "memory_fragments",
    "continuity_memory_matches", "continuity_history_matches",
    "followup_contract", "followup_availability",
    "expression_context", "reply_repetition_context", "image_observation",
    # Contracts that decide the delivery shape.
    "delivery_contract", "delivery_attachments", "voice_available", "voice_reply", "reply_language", "visible_punctuation_policy",
    "available_skills", "interaction_mode", "reply_composition", "reply_text_constraints",
    "description_shortcut_contract", "story_shortcut_contract",
)


def _backfill_group_speakers(rows, group_chat):
    """Backfill missing main-character speaker metadata on assistant rows in group turns."""
    if not isinstance(group_chat, dict) or not group_chat:
        return rows
    main = group_chat.get('main_character') or {}
    current = group_chat.get('current_speaker') or {}
    main_id = main.get('id')
    if not main_id:
        return rows
    names = {
        actor['id']: actor['name']
        for actor in (main, current)
        if isinstance(actor, dict) and actor.get('id') and actor.get('name')
    }
    updated = []
    for row in rows:
        if isinstance(row, dict) and row.get('role') == 'assistant':
            speaker_id = row.get('speaker_character_id') or main_id
            needs_id = not row.get('speaker_character_id')
            needs_name = not row.get('speaker_name') and speaker_id in names
            if needs_id or needs_name:
                row = dict(row)
                row['speaker_character_id'] = speaker_id
                if needs_name:
                    row['speaker_name'] = names[speaker_id]
        updated.append(row)
    return updated


def _reply_constraints(batch_text: str, expected_count: int | None, *, description: bool, instruction=None) -> dict:
    constraints = {"required_bubble_count": expected_count, "paragraph_unit": "one_bubble"}
    if instruction is not None:
        constraints["system_instruction"] = instruction
    if not description and requested_single_sentence(batch_text):
        constraints['required_sentence_count'] = 1
    return constraints


def _degraded_prompt_data(prompt_data: dict, rounds: int = 6) -> dict:
    """Build the controlled degraded retry input.

    Deterministic and allowlist-based on purpose. It keeps the task, the staged
    facts, the saved preferences and every already-executed operation, and only
    shrinks two things: the transcript is cut to whole recent rounds (so a reply
    still has its antecedent instead of a dangling three-message tail), and the
    per-turn skill manuals are reduced. Nothing here re-runs a tool.
    """
    keep = {key: prompt_data[key] for key in _DEGRADED_KEEP_KEYS if key in prompt_data}
    instruction = (prompt_data.get('reply_constraints') or {}).get('system_instruction') or {}
    if instruction.get('kind') == 'random_event':
        rounds = NORMAL_RECENT_ROUNDS
    window = prompt_data.get("recent_raw_messages") or []
    keep["recent_raw_messages"] = recent_round_messages(window, rounds) if window else []
    previous = prompt_data.get("previous_attempt")
    if isinstance(previous, dict):
        keep["previous_attempt"] = {
            "reply": previous.get("reply") or "",
            # Already-executed operations are retained verbatim so the retry
            # cannot repeat a staged write or a sent asset.
            "tool_attempts": list(previous.get("tool_attempts") or []),
        }
    keep["degraded_recovery"] = {
        "attempt": 1,
        "maximum": 1,
        "reason": AUTONOMOUS_NORMAL_TEXT['degraded_recovery_1'],
        "kept": AUTONOMOUS_NORMAL_TEXT['degraded_recovery_2'],
    }
    keep["completion_feedback"] = AUTONOMOUS_NORMAL_TEXT['degraded_recovery_3']
    keep["required_tools_before_reply"] = []
    return keep


async def _run_autonomous_turn(*, messages, character_profile, environment, model_config,
                              scene_state=None,
                              recent_emotional_carryover=None, character_cognitive_meta=None,
                              memory_store=None, history_reader=None, legacy_memory_reader=None,
                              current_image_blocks=None, sticker_tools=None, speaker_character_id=None, web_search_tools=None,
                              calendar_memory=None, memory_fragments=None, relationship_context=None, relationship_updater=None,
                              source_reader=None, prior_image_reader=None, user_avatar_reader=None, history_image_tools=None,
                              web_image_tools=None, group_history_reader=None, voice_available=None,
                              business_tools=None, usage_sink=None, input_channel=None, retrieval_progress=None,
                              personal_preferences="", agent_language_style=None, harness_runner=run_harness_turn, deadline=None, internal_task=None,
                              defer_state=False, allow_fast_path=False, user_profile=None):
    # Every repair/recovery shares the same finite budget. A model-level output
    # capacity must never become an effectively unlimited chat reply budget.
    started = time.monotonic()
    exploration_deadline = started + NORMAL_EXPLORATION_LIMIT_SECONDS
    delivery_deadline = started + NORMAL_TOTAL_LIMIT_SECONDS
    recent = visible_messages(messages)
    latest_index = next((i for i in range(len(recent)-1, -1, -1) if recent[i]["role"] == "user"), None)
    if internal_task is not None and internal_task != 'new_contact_opening':
        raise ValueError("Unknown internal Agent task")
    if internal_task and recent:
        raise ValueError("New-contact opening requires an empty conversation")
    if latest_index is None and not internal_task:
        raise NormalAgentError("Autonomous chat requires a visible user message")
    latest = recent[latest_index] if latest_index is not None else {}
    batch = user_batch(recent)
    # Twenty complete exchanges for chat and dice; the current batch is separate.
    batch_start = latest_index - len(batch) + 1 if latest_index is not None else 0
    window = recent_round_messages(recent[:batch_start] + recent[latest_index+1:], NORMAL_RECENT_ROUNDS) if latest_index is not None else []
    instruction = current_system_instruction(recent)
    batch_text = instruction["content"] if instruction else "\n".join(str(m.get("content") or "") for m in batch)
    source_times = _source_message_times(window + batch)
    tools = {}
    trace = []
    observations = []
    current_relationship_state = _relationship_execution_contract(relationship_context)
    current_relationship_state = {key: current_relationship_state[key] for key in _RELATIONSHIP_CORE_KEYS}
    relationship_state_update = None
    relationship_proposal = None
    relationship_revision_sources = set()
    relationship_update_lock = asyncio.Lock()
    captured_emotional_state = None
    captured_physical_scene = None
    expressions = ReplyExpressions()
    user_expression = expressions.observe_user(window, batch)

    def capability(name, description, schema, callback):
        if defer_state and name in {"stage_memory", "request_memory_review"}:
            return
        sends_progress = retrieval_progress is not None and not instruction and name in RETRIEVAL_TOOLS
        requires_progress = sends_progress and name in FACT_RETRIEVAL_TOOLS
        if sends_progress:
            guidance = FACT_RETRIEVAL_GUIDANCE if requires_progress else WORKING_REPLY_GUIDANCE
            field = {'type': 'string', 'maxLength': 160, 'description': guidance}
            schema = {**schema, 'properties': {**schema.get('properties', {}), WORKING_REPLY_FIELD: field}}
            if requires_progress:
                field['minLength'] = 1
                schema['required'] = [*schema.get('required', ()), WORKING_REPLY_FIELD]
            description += '\n' + guidance

        async def call(arguments):
            arguments = dict(arguments)
            acknowledgement = working_reply_text(arguments.pop(WORKING_REPLY_FIELD, None)) if sends_progress else ''
            event = {"tool": name, "arguments": dict(arguments), "success": False}
            trace.append(event)
            try:
                sticker_action = name in {'search_stickers', 'stage_sticker'} or (
                    name == 'stage_web_image' and arguments.get('purpose') == 'sticker'
                )
                if sticker_action and (instruction or not expressions.sticker_approved):
                    raise HarnessToolValidationError("先用 decide_chat_expression 审批图片表情包。")
                if name == 'decide_chat_expression' and instruction:
                    raise HarnessToolValidationError("本轮系统指令禁用辅助表情。")
                if requires_progress and not acknowledgement:
                    raise HarnessToolValidationError('请在 working_reply 写一行给用户看的简短查证预告。')
                if acknowledgement:
                    await retrieval_progress(name, acknowledgement)
                value = await callback(arguments)
            except Exception as exc:
                # Keep failure context inside the Agent trace.  The client still
                # receives the existing generic save error, but an isolated
                # acceptance run can now identify which tool contract failed.
                event["error"] = f"{type(exc).__name__}: {exc}"
                raise
            event["success"] = True
            from .agent_logging import snapshot
            observations.append({"tool": name, "arguments": dict(arguments), "result": snapshot(value)})
            return value
        tools[name] = HarnessTool(callback=call, description=description, parameters=schema)

    expressions.register(capability)
    math_context = batch_text + "\n" + "\n".join(
        str(message.get('content') or '') for message in window[-8:] if message.get('role') == 'user')
    if re.search(r'(?:\d\s*[+\-*/^=×÷]|[xy]\s*=|\bx\s*[²³^*+\-/=]|算一下|计算|求和|方程|数列|概率|积分|求导|平方根|开方|求零点|求顶点|圆周率|三角函数|正弦|余弦|对数|根号|阶乘|导数|极限|组合数|排列数|求值)',
                 math_context, re.I):
        async def calculate(arguments):
            from .autonomous_calculation import calculate_math
            try:
                return calculate_math(arguments)
            except ValueError as exc:
                raise HarnessToolValidationError(str(exc)) from exc

        capability('calculate_math', AUTONOMOUS_NORMAL_TEXT['calculate_math_1'], {
            'type': 'object', 'properties': {
                'task': {'type': 'string', 'enum': ['evaluate', 'quadratic', 'code']},
                'expression': {'type': 'string', 'maxLength': 160},
                'x_value': {'type': 'string', 'maxLength': 32},
                'code': {'type': 'string', 'maxLength': 2000}},
            'required': ['task'], 'additionalProperties': False}, calculate)

    if relationship_updater is not None:
        async def update_relationship(arguments):
            nonlocal relationship_state_update, relationship_proposal
            proposal = _relationship_execution_contract(arguments)
            proposed = {key: proposal[key] for key in current_relationship_state}
            async with relationship_update_lock:
                new_sources = set(relationship_revision_sources)
                if relationship_state_update is not None:
                    if proposed == relationship_proposal:
                        return {"relationship_state": relationship_state_update, "changed": False,
                                "staged": False, "duplicate_ignored": True,
                                "relationship_execution_contract": _relationship_execution_contract(relationship_state_update)}
                    if not new_sources.intersection(arguments.get("source_message_ids") or ()):
                        raise HarnessToolValidationError(AUTONOMOUS_NORMAL_TEXT['update_relationship_1'])
                try:
                    update = await relationship_updater(arguments)
                except ValueError as exc:
                    raise HarnessToolValidationError(str(exc)) from exc
                state = update.get("relationship_state") if isinstance(update, dict) else None
                contract = _relationship_execution_contract(state)
                relationship_state_update = {key: contract[key] for key in current_relationship_state}
                relationship_proposal = proposed
                relationship_revision_sources.difference_update(new_sources)
                return {**update, "relationship_state": relationship_state_update,
                        "relationship_execution_contract": contract}
        capability("update_relationship_state",
            AUTONOMOUS_NORMAL_TEXT['run_autonomous_turn_1'], {
                "type": "object", "properties": {
                    "relationship_stage": {"type": "string", "enum": ["new_contact", "uncertain", "familiar",
                        "mentor_student", "trusted_companion", "family_like", "flirting", "committed_partner",
                        "intimate_partner", "broken_up", "in_conflict", "mutual_dislike", "hurtful_dynamic"]},
                    "character_intimacy_style": {"type": "string", "enum": ["cautious", "balanced", "playful", "open"]},
                    "requested_escalation": {"type": "string", "enum": ["none", "affection", "flirting",
                        "physical_intimacy", "sexual_intimacy", "dominance_identity", "long_term_commitment",
                        "biography_rewrite", "world_rewrite"]},
                    "user_pressure_level": {"type": "string", "enum": ["low", "medium", "high"]},
                    "source_message_ids": {"type": "array", "minItems": 1, "maxItems": 20,
                        "items": {"type": "string", "minLength": 1, "maxLength": 200}},
                    "occurred_at": {"type": "string", "minLength": 1, "maxLength": 80}},
                "required": ["relationship_stage", "character_intimacy_style", "requested_escalation",
                    "user_pressure_level", "source_message_ids", "occurred_at"], "additionalProperties": False},
            update_relationship)

    if history_reader:
        history_cursor = window[0].get("message_id") if window else None
        async def history(arguments):
            nonlocal history_cursor
            call_args = dict(arguments)
            if "before_sequence" not in call_args and "before_message_id" not in call_args and history_cursor:
                call_args["before_message_id"] = history_cursor
            rows = visible_messages(await history_reader(**call_args))
            page_times = _source_message_times(rows)
            source_times.update(page_times)
            if memory_store is not None:
                memory_store.allow_visible_sources(str(m["message_id"]) for m in rows if m.get("message_id"))
            if rows:
                history_cursor = rows[0].get("message_id")
            return {"messages": rows, "next_before_message_id": rows[0].get("message_id") if rows else None,
                    "next_before_sequence": rows[0].get("sequence_number") if rows else None,
                    "source_message_times": page_times}
        capability("read_history", AUTONOMOUS_NORMAL_TEXT['run_autonomous_turn_2'], {
            "type": "object", "properties": {"before_sequence": {"type": "integer", "minimum": 0},
                "before_message_id": {"type": "string", "minLength": 1, "maxLength": 256},
                "limit": {"type": "integer", "minimum": 1, "maximum": 40}}, "additionalProperties": False}, history)
    if group_history_reader:
        async def group_history(arguments):
            originals = await group_history_reader(**arguments)
            rows = visible_messages(originals)
            metadata = {r['message_id']: r for r in originals}
            for row in rows:
                row.update({key: metadata[row['message_id']][key] for key in (
                    'conversation_id', 'main_character_id', 'conversation_title')
                    if key in metadata[row['message_id']]})
            source_times.update(_source_message_times(rows))
            if memory_store is not None:
                memory_store.allow_visible_sources(r['message_id'] for r in rows)
            return {'messages': rows, 'next_before_message_id': rows[0]['message_id'] if rows else None,
                    'source_message_times': _source_message_times(rows)}
        capability('read_group_experience',
            AUTONOMOUS_NORMAL_TEXT['run_autonomous_turn_3'], {
            'type': 'object', 'properties': {'query': {'type': 'string', 'maxLength': 200},
                'before_message_id': {'type': 'string', 'minLength': 1, 'maxLength': 256},
                'limit': {'type': 'integer', 'minimum': 1, 'maximum': 40}},
            'additionalProperties': False}, group_history)
    if source_reader:
        async def originals(arguments):
            rows = visible_messages(await source_reader(**arguments))
            source_times.update(_source_message_times(rows))
            if memory_store is not None:
                memory_store.allow_visible_sources(m['message_id'] for m in rows if m.get('message_id'))
            return {'messages': rows, 'source_message_times': _source_message_times(rows)}
        capability('read_original_messages', AUTONOMOUS_NORMAL_TEXT['run_autonomous_turn_4'], {
            'type':'object','properties':{'message_ids':{'type':'array','minItems':1,'maxItems':40,
            'items':{'type':'string','maxLength':256}}},'required':['message_ids'],'additionalProperties':False}, originals)
    if history_image_tools:
        history_image_tools.register(capability)
    if prior_image_reader:
        async def prior_images(arguments):
            return await prior_image_reader()
        capability('read_prior_images', AUTONOMOUS_NORMAL_TEXT['run_autonomous_turn_5'],
                   {'type':'object','properties':{},'additionalProperties':False}, prior_images)
    if user_avatar_reader:
        from .autonomous_images import USER_AVATAR_GUIDANCE, USER_AVATAR_TOOL

        async def user_avatar(arguments):
            return await user_avatar_reader()

        capability(USER_AVATAR_TOOL, USER_AVATAR_GUIDANCE,
                   {'type': 'object', 'properties': {}, 'additionalProperties': False}, user_avatar)
    if business_tools:
        business_tools.register(capability)
    if memory_store is not None:
        if legacy_memory_reader:
            async def legacy_material(arguments):
                return await legacy_memory_reader(**arguments)
            capability('read_legacy_memory', AUTONOMOUS_NORMAL_TEXT['run_autonomous_turn_9'], {
                'type':'object','properties':{'query':{'type':'string','maxLength':300},
                    'offset':{'type':'integer','minimum':0}},'additionalProperties':False}, legacy_material)
        async def request_review(arguments):
            from importlib import import_module
            evidence = import_module(memory_store.__class__.__module__.rsplit('.',1)[0]+'.evidence')
            target = arguments or {'category':'daily','period':datetime.now(evidence.LOCAL).date().isoformat()}
            try:
                evidence.period_bounds(target['category'], target['period'])
            except (ValueError, KeyError, TypeError):
                raise HarnessToolValidationError('Provide a valid category and period, e.g. annual / 2025') from None
            memory_store.review_requested = True
            memory_store.review_target = target
            return {"staged": True, "note": AUTONOMOUS_NORMAL_TEXT['request_review_1']}
        capability("request_memory_review", AUTONOMOUS_NORMAL_TEXT['run_autonomous_turn_6'], {
            "type": "object", "properties": {'category':{'type':'string','enum':['daily','weekly','monthly','annual']},
                'period':{'type':'string','maxLength':10}}, "additionalProperties": False}, request_review)
        async def search(arguments):
            matches = await memory_store.search(**arguments)
            legacy = await legacy_memory_reader(arguments.get("query", "")) if legacy_memory_reader else ""
            return {"memories": matches, "legacy_memory": legacy,
                    "note": AUTONOMOUS_NORMAL_TEXT['search_1']}
        capability("search_memory", AUTONOMOUS_NORMAL_TEXT['run_autonomous_turn_7'], {
            "type": "object", "properties": {"query": {"type": "string", "maxLength": 300},
                "kind": {"type": "string", "enum": ["fact", "current_scene"]},
                "limit": {"type": "integer", "minimum": 1, "maximum": 12}}, "additionalProperties": False}, search)
        async def stage(arguments):
            try:
                require_importance(arguments)
                if (arguments.get('kind') == 'fact' and arguments.get('status') != 'retracted'
                        and contains_expression_directive(arguments['content'])):
                    raise ValueError('表达指令归 personal_preferences。只记录独立且有依据的生活内容。')
                return memory_store.stage(**arguments)
            except ValueError as exc:
                # These are the store's fixed public field/evidence validations;
                # operational/database exceptions remain private runtime errors.
                raise HarnessToolValidationError(str(exc)) from exc
        capability("stage_memory", AUTONOMOUS_NORMAL_TEXT['run_autonomous_turn_8'], {
            "type": "object", "properties": {
                "kind": {"type": "string", "enum": ["fact", "current_scene"]},
                "category": {"type": "string", "enum": ["fact", "preference", "commitment", "episode", "activity", "relationship", "understanding", "self_thread", "current_scene"]},
                "status": {"type": "string", "enum": ["active", "planned", "completed", "cancelled", "retracted"]},
                "certainty": {"type": "string", "enum": ["explicit", "observed", "inferred"]},
                "content": {"type": "string", "minLength": 1, "maxLength": 2000},
                "importance": dict(IMPORTANCE_SCHEMA),
                "source_message_ids": {"type": "array", "minItems": 1, "maxItems": 20,
                    "items": {"type": "string", "minLength": 1, "maxLength": 200}},
                "occurred_at": {"type": ["string", "null"], "minLength": 1, "maxLength": 80,
                    "description": AUTONOMOUS_NORMAL_TEXT['run_autonomous_turn_10']},
                "entry_id": {"type": "string", "minLength": 1, "maxLength": 100},
                "expected_version": {"type": "integer", "minimum": 0}},
            "required": ["kind", "content", "source_message_ids", "occurred_at", "importance"], "additionalProperties": False}, stage)
    if sticker_tools is not None:
        sticker_tools.register(capability)
    if web_search_tools is not None:
        web_search_tools.register(capability)
    if web_image_tools is not None:
        web_image_tools.require_exact_match = bool(re.search(
            r'不要替代|不接受近似|找不到.{0,8}(?:别发|不要发)|no alternatives|do not send if',
            batch_text, re.I))
        web_image_tools.register(capability)
    request = getattr(business_tools, 'request', None)
    group_chat = {}
    if request is not None:
        from .normal_speaker import group_chat_writer_context
        group_chat = group_chat_writer_context(request)
    if group_chat:
        window = _backfill_group_speakers(window, group_chat)
    is_spirit_reply = bool(getattr(request, '_normal_dead_spirit_reply', False))
    is_description = not is_spirit_reply and bool(getattr(getattr(business_tools, 'shortcut', None), 'description', False))
    expected_count = 1 if is_spirit_reply else (3 if is_description else requested_reply_count(batch_text))
    prompt_data = {"character_profile": character_profile, "recent_raw_messages": window,
        "latest_user_message": latest, "current_user_batch": batch, "environment": environment,
        "server_time": datetime.now(timezone.utc).isoformat(), "memory_enabled": memory_store is not None,
        "current_images_available": bool(current_image_blocks), "stickers_available": sticker_tools is not None,
        "web_images_available": web_image_tools is not None,
        "available_sticker_sources": (["platform"] if sticker_tools is not None else [])
                                     + (["derpibooru"] if web_image_tools is not None else []),
        "web_search_available": web_search_tools is not None, "calendar_memory": calendar_memory,
        "memory_fragments": memory_fragments, "defer_reply_state": defer_state,
        "relationship_context": relationship_context,
        "relationship_state": _prompt_relationship_state(current_relationship_state),
        "relationship_execution_contract": _relationship_execution_contract(current_relationship_state),
        "source_message_times": source_times,
        "expression_context": {**build_expression_context(recent[:latest_index], speaker_character_id=speaker_character_id),
                               **user_expression},
        "reply_repetition_context": build_reply_repetition_context(recent[:latest_index], speaker_character_id=speaker_character_id),
        "reply_constraints": _reply_constraints(batch_text, expected_count, description=is_description, instruction=instruction)}
    if personal_preferences:
        prompt_data["saved_custom_preferences"] = personal_preferences
    if isinstance(recent_emotional_carryover, dict) and recent_emotional_carryover:
        prompt_data["recent_emotional_carryover"] = recent_emotional_carryover
    if isinstance(character_cognitive_meta, dict) and character_cognitive_meta:
        prompt_data["character_cognitive_meta"] = character_cognitive_meta
    if voice_available is not None:
        prompt_data['voice_available'] = voice_available
    if agent_language_style in AGENT_LANGUAGE_STYLE_GUIDANCE:
        prompt_data["response_style_guidance"] = AGENT_LANGUAGE_STYLE_GUIDANCE[agent_language_style]
    if internal_task:
        from .Prompts import NEW_CONTACT_OPENING_TASK
        prompt_data['internal_task'] = {'type': internal_task, 'instructions': NEW_CONTACT_OPENING_TASK}
    if scene_state is not None:
        prompt_data['current_scene'] = scene_state
    if business_tools and hasattr(business_tools, 'finalize_delivery'):
        from .autonomous_followup import followup_contract, eligibility
        if not defer_state:
            prompt_data['followup_contract'] = followup_contract
        prompt_data['followup_availability'] = {'enabled': not bool(eligibility(business_tools)),
                                               'reason': eligibility(business_tools)}
        if not is_spirit_reply:
            if business_tools.shortcut.description:
                prompt_data['description_shortcut_contract'] = business_tools.shortcut.guidance
            elif business_tools.shortcut.story:
                prompt_data['story_shortcut_contract'] = business_tools.shortcut.guidance
    uses_renderer = (model_config.get(RENDERER_CONFIG_KEY) == REPLY_RENDERER_MODEL
                     and not internal_task and not getattr(business_tools, 'death_expected', False)
                     and not is_spirit_reply
                     and not getattr(request, '_normal_internal_proactive_trigger', False))
    if uses_renderer:
        prompt_data['reply_composition'] = 'semantic_packet'
        prompt_data.update(await _continuity_context(memory_store, batch_text, window + batch))
    renderer_trace = {'status': 'disabled'}
    fallback_constraints = None
    fallback_thought_names = {}
    fallback_bubble_count = None
    fallback_delivery = None
    attachment_tools = {'sticker_tools': sticker_tools, 'history_image_tools': history_image_tools,
                        'web_image_tools': web_image_tools}
    required_memory_ids = {str(m.get('message_id')) for m in batch if not defer_state and memory_store is not None
        and memory_store.has_allowed_source(str(m.get('message_id') or ''))
        and _explicit_memory_request(str(m.get('content') or ''))}
    from .source_verbatim import GUIDANCE as COPY_GUIDANCE, SourceCopy, TOOL as COPY_TOOL

    def copy_for_batch():
        if uses_renderer and not instruction and hasattr(web_search_tools, 'read_copy_source'):
            copy = SourceCopy(web_search_tools, batch_text, window)
            copy.register(capability)
            return copy
        tools.pop(COPY_TOOL, None)
        return None

    source_copy = copy_for_batch()
    if source_copy and source_copy.requested:
        exploration_deadline = started + 95
    require_search = web_search_tools is not None and explicit_search(batch_text)
    totals: dict[str, int | float] = {}
    llm_api_calls = 0
    used_tool_calls = 0
    attempt_usage = {}
    trace_before = len(trace)
    format_repairs = 0
    automatic_retries = 0
    repairing_output = False
    tools_exhausted = False
    tool_budget_state = {}
    delivery_reasons: list[str] = []
    fast_trace = {}

    if allow_fast_path and defer_state and model_config.get(RENDERER_CONFIG_KEY) == REPLY_RENDERER_MODEL:
        from . import fast_path_router
        from .agent_logging import logged_fast_path, write
        if fast_path_router.enabled():
            delivery = delivery_state(window, speaker=speaker_character_id,
                                      main=getattr(request, 'character_id', speaker_character_id))
            fast_context = prompt_data
            raw_user_profile = (user_profile if isinstance(user_profile, dict)
                                else getattr(request, '_normal_user_background', None))
            if isinstance(raw_user_profile, dict) and raw_user_profile:
                fast_context = {**fast_context, 'user_profile': raw_user_profile}
            temp_group_active = bool(
                getattr(request, '_temp_group_active_for_turn', False)
                or getattr(request, '_normal_temp_group_auto_continue', False)
            )
            if group_chat or temp_group_active:
                participants_meta = [
                    {
                        'id': str(p.get('character_id') or '').strip(),
                        'name': str(p.get('name') or p.get('character_id') or '').strip(),
                        'is_primary': bool(p.get('is_primary', False)),
                    }
                    for p in (getattr(request, '_temp_group_participants', None) or [])
                    if isinstance(p, dict) and str(p.get('character_id') or '').strip()
                ]
                main_cid = str(
                    (group_chat.get('main_character') or {}).get('id')
                    or getattr(request, 'character_id', '')
                    or speaker_character_id
                    or ''
                ).strip()
                main_cname = str(
                    (group_chat.get('main_character') or {}).get('name')
                    or next((p['name'] for p in participants_meta if p['id'] == main_cid), '')
                    or main_cid
                ).strip()
                cur_cid = str(
                    (group_chat.get('current_speaker') or {}).get('id')
                    or speaker_character_id
                    or main_cid
                ).strip()
                cur_cname = str(
                    (group_chat.get('current_speaker') or {}).get('name')
                    or next((p['name'] for p in participants_meta if p['id'] == cur_cid), '')
                    or _profile_character_name(character_profile)
                    or cur_cid
                ).strip()
                last_sid = str(getattr(request, '_temp_group_last_speaker_id', '') or '').strip()
                last_sname = next(
                    (p['name'] for p in participants_meta if p['id'] == last_sid),
                    last_sid,
                )
                base_group = dict(group_chat) if isinstance(group_chat, dict) else {}
                base_group.setdefault('main_character', {'id': main_cid, 'name': main_cname})
                base_group.setdefault('current_speaker', {'id': cur_cid, 'name': cur_cname})
                chronological_source = _backfill_group_speakers(recent, base_group) if recent else []
                fast_group_chat = {
                    **base_group,
                    'temp_group_active': temp_group_active,
                    'auto_continue': bool(getattr(request, '_normal_temp_group_auto_continue', False)),
                    **({'participants': participants_meta} if participants_meta else {}),
                    **({'last_speaker': {'id': last_sid, 'name': last_sname}} if last_sid else {}),
                    'chronological_messages': chronological_source,
                    'latest_is_user': bool(latest_index is not None and latest_index == len(recent) - 1),
                }
                fast_context = {**fast_context, 'group_chat': fast_group_chat}
            reason = fast_path_router.pre_escalation_reason(
                fast_context, batch_text, delivery=delivery, request=request, business_tools=business_tools,
                source_copy=bool(source_copy and source_copy.requested), speaker=speaker_character_id)
            seal_input = getattr(input_channel, 'try_seal', None)
            if input_channel is not None and not callable(seal_input):
                reason = reason or 'live_input_unsealable'
            if reason or not uses_renderer:
                fast_trace = {'route_path': 'pre_escalate:' + (reason or 'special_turn'),
                              'thinking_tokens': 0, 'thinking_chars': 0, 'elapsed_ms': 0, 'gemma_perf': {}}
            else:
                async with logged_fast_path(REPLY_RENDERER_MODEL) as fp_status:
                    local = await fast_path_router.run_fast_reply(
                        fast_context, batch_text, delivery=delivery, preferences=personal_preferences, trace=fast_trace, write=write,
                        timeout_seconds=delivery_deadline - time.monotonic())
                    if local is not None and hasattr(business_tools, 'finalize_delivery'):
                        try:
                            business_tools.finalize_delivery(json.loads(local.envelope))
                        except ValueError:
                            fast_trace.update(route_path='fallback_dual', fallback_reason='delivery_validation')
                            local = None
                    if local is not None and seal_input is not None and not seal_input():
                        # The live Harness will drain the pending rows and reply to the full batch.
                        fast_trace.update(route_path='fallback_dual', fallback_reason='supplemental_input')
                        local = None
                    if local is not None:
                        fp_status['succeeded'] = True
                if local is not None:
                    counters = {'usage': fast_trace.get('usage', {}), 'llm_api_calls': 1, 'tool_call_count': 0,
                                'tool_trace': trace, 'automatic_retries': 0, 'billable': False}
                    if usage_sink is not None:
                        usage_sink({**counters, 'incomplete': False})
                    await write('NORMAL_12B_FAST_PATH', fast_trace)
                    return {**counters, 'finish_reason': 'completed',
                            'final_response': local.envelope, 'envelope': local.envelope,
                            'bubble_count': local.bubble_count, 'required_bubble_count': expected_count,
                            'input_message_ids': [m.get('message_id') for m in window + batch],
                            'memory_store': memory_store, 'scene_patch': None,
                            'interaction_mode': local.interaction_mode,
                            'reply_renderer': {'status': 'rendered', 'model': REPLY_RENDERER_MODEL,
                                               'fast_path': True, 'attempts': 1,
                                               'elapsed_ms': fast_trace['elapsed_ms'], 'usage': counters['usage']},
                            'fast_path': fast_trace}
            await write('NORMAL_12B_FAST_PATH', fast_trace)

    if input_channel is not None:
        prepare_input = input_channel.prepare_input
        async def supplemental_input(rows):
            nonlocal batch, batch_text, latest, expected_count, require_search, repairing_output
            nonlocal fallback_delivery, is_description, instruction, source_copy, exploration_deadline, uses_renderer
            update, blocks = await prepare_input(rows)
            fallback_delivery = None
            previous_batch_ids = {m.get('message_id') for m in batch}
            batch, latest = update['current_user_batch'], update['latest_user_message']
            update['expression_context'] = {
                **{key: value for key, value in prompt_data['expression_context'].items()
                   if key != 'engagement_instruction'},
                **expressions.observe_user(window, batch),
            }
            new_message_ids = {m['message_id'] for m in batch if m.get('message_id')} - previous_batch_ids
            relationship_revision_sources.update(new_message_ids)
            if new_message_ids and expressions.emoji_options:
                expressions.emoji_options = ()
                update['expression_context']['emoji_reconsideration'] = (
                    '已收到补发消息，先前 Emoji 候选已清空，如需继续发送请按最新原文重新审批。'
                )
            if new_message_ids and relationship_state_update is not None:
                update['relationship_state'] = _prompt_relationship_state(relationship_state_update)
                update['relationship_execution_contract'] = _relationship_execution_contract(relationship_state_update)
                update['relationship_revision_instruction'] = AUTONOMOUS_NORMAL_TEXT['relationship_revision_instruction']
            instruction = current_system_instruction(batch)
            batch_text = instruction['content'] if instruction else '\n'.join(m.get('content', '') for m in batch)
            is_description = not is_spirit_reply and bool(instruction and instruction['kind'] in DESCRIPTION_TARGETS)
            expected_count = 1 if is_spirit_reply else (3 if is_description else requested_reply_count(batch_text))
            source_times.update(update['source_message_times'])
            required_memory_ids.update(m['message_id'] for m in rows if memory_store is not None
                and memory_store.has_allowed_source(m['message_id']) and _explicit_memory_request(m.get('content', '')))
            require_search = web_search_tools is not None and explicit_search(batch_text)
            if uses_renderer and getattr(business_tools, 'death_expected', False):
                uses_renderer = False
                prompt_data.pop('reply_composition', None)
                update['reply_composition'] = 'direct'
            source_copy = copy_for_batch()
            if source_copy and source_copy.requested:
                exploration_deadline = started + 95
            update['reply_constraints'] = _reply_constraints(batch_text, expected_count, description=is_description, instruction=instruction)
            if fallback_constraints is not None:
                fallback_constraints.pop('required_sentence_count', None)
                fallback_constraints.pop('emoji_options', None)
                fallback_constraints.pop('emoji_verbatim', None)
                fallback_constraints.update(reply_emoji_constraints(
                    fallback_constraints, batch, shortcut=instruction is not None,
                    approved_options=expressions.emoji_options,
                ))
                if update['reply_constraints'].get('required_sentence_count') == 1:
                    fallback_constraints['required_sentence_count'] = 1
                update['reply_text_constraints'] = fallback_constraints
            if uses_renderer:
                update.update(await _continuity_context(memory_store, batch_text, window + batch))
            prompt_data.update(update)
            repairing_output = False
            task = sticker_reaction_task(system_instruction_model_task(update))
            return [{'type': 'text', 'text': json.dumps({'task_update': True, **task}, ensure_ascii=False)}, *blocks]
        input_channel.prepare_input = supplemental_input

    def enter_delivery(reason: str, reply: str = "") -> None:
        """Close exploration once, from either the runtime or our own timer.

        Both expiry paths must produce the same delivery context: staged evidence
        ("necessary facts"), the staged relationship contract, the operations
        already executed, and a phase-tagged reason. Nothing gathered so far is
        dropped, so the delivery pass never has to re-run a tool.
        """
        nonlocal tools_exhausted, repairing_output, require_search
        if tools_exhausted:
            return
        tools_exhausted = True
        repairing_output = True
        require_search = False
        delivery_reasons.append(reason)
        if relationship_state_update is not None:
            prompt_data['relationship_state'] = _prompt_relationship_state(relationship_state_update)
            prompt_data['relationship_execution_contract'] = _relationship_execution_contract(relationship_state_update)
        prompt_data["verified_observations"] = list(observations)
        prompt_data["previous_attempt"] = {
            "reply": reply, "tool_attempts": list(trace),
        }
        prompt_data["completion_feedback"] = (
            AUTONOMOUS_NORMAL_TEXT['prompt_data_completion_feedback_5']
            + (AUTONOMOUS_NORMAL_TEXT['prompt_data_completion_feedback_6']
               if fallback_constraints is None and web_image_tools is not None
               and web_image_tools.delivery_context() else
               AUTONOMOUS_NORMAL_TEXT['prompt_data_completion_feedback_7']) +
            AUTONOMOUS_NORMAL_TEXT['prompt_data_completion_feedback_3'])

    try:
        for recovery_attempt in range(2):
            try:
                for attempt in range(4):
                    now = time.monotonic()
                    if now >= delivery_deadline:
                        raise NormalAgentDeadlineError('本次模型回复超时，消息已保留，请稍后重试。')
                    if tool_budget_state.get('delivery_started') or tool_budget_state.get('delivery_deadline') is not None:
                        enter_delivery('exploration_closed')
                    elif not tools_exhausted and now >= exploration_deadline:
                        enter_delivery('exploration_deadline_exceeded')
                    pending_tools = ([] if tools_exhausted or not require_search or any(
                        e['tool'] in {'web_search', 'search_images', COPY_TOOL} and e['success'] for e in trace)
                        else [AUTONOMOUS_NORMAL_TEXT['pending_tools_1'] if web_image_tools else 'web_search'])
                    if not tools_exhausted and getattr(business_tools, 'reminder_expected', False) and not any(
                            p['kind'] == 'agreed' for p in business_tools.schedules):
                        pending_tools.append('stage_schedule')
                    if (not tools_exhausted and getattr(business_tools, 'death_expected', False)
                            and getattr(business_tools, 'lifecycle', None) is None
                            and not getattr(request, '_normal_internal_proactive_trigger', False)):
                        pending_tools.append('stage_character_death')
                    if not tools_exhausted and source_copy and (
                            (source_copy.requested and not source_copy.attempted) or source_copy.selection_required):
                        pending_tools.append(COPY_TOOL)
                    if (not tools_exhausted and not instruction and not (source_copy and source_copy.requested)
                            and ('engagement_instruction' in prompt_data['expression_context']
                                 or re.search(r'圆满成功|大获成功|派对.{0,8}顺利|激动得|兴奋极了|一起庆祝', batch_text))
                            and not any(e['tool'] == 'decide_chat_expression' and e['success'] for e in trace)):
                        pending_tools.append('decide_chat_expression')
                    prompt_data['required_tools_before_reply'] = pending_tools
                    trace_before = len(trace)
                    attempt_usage = {}
                    async def capture_attempt(awaitable):
                        nonlocal attempt_usage
                        try:
                            return await awaitable
                        except BaseException as exc:
                            # Preserve usage before the stage timer converts cancellation into a timeout.
                            attempt_usage = getattr(exc, 'harness_usage', {})
                            raise
                    model_task = sticker_reaction_task(system_instruction_model_task(prompt_data))
                    if attempt:
                        model_task = {**model_task, 'output_repair_instruction': AUTONOMOUS_NORMAL_TEXT['result_2'].strip()}
                    text_input = json.dumps(model_task, ensure_ascii=False)
                    system_prompt = SYSTEM + "\n\n" + SYSTEM_INSTRUCTION_POLICY
                    if uses_renderer:
                        system_prompt += "\n\n" + PLAN_CONTRACT
                    if source_copy is not None:
                        system_prompt += "\n\n" + COPY_GUIDANCE
                    delivery_blocks = (web_image_tools.delivery_context()
                                       if tools_exhausted and fallback_constraints is None
                                       and web_image_tools is not None else [])
                    image_delivery_available = bool(delivery_blocks)
                    image_blocks = [*(current_image_blocks or []), *delivery_blocks]
                    harness_input = ([{"type": "text", "text": text_input}, *image_blocks]
                                     if image_blocks else text_input)
                    remaining = max(0.001, delivery_deadline - time.monotonic())
                    attempt_timeout = remaining if tools_exhausted else min(remaining, max(0.001, exploration_deadline - time.monotonic()))
                    attempt_timer = asyncio.timeout(attempt_timeout)
                    try:
                        async with attempt_timer:
                            result = await capture_attempt(harness_runner(
                                harness_input, model_config,
                                {k: v for k, v in tools.items() if not tools_exhausted or
                                 (image_delivery_available and k == 'stage_web_image')},
                                system_prompt=system_prompt,
                                timeout_seconds=attempt_timeout,
                                model_call_timeout_seconds=NORMAL_MODEL_CALL_LIMIT_SECONDS,
                                max_tokens=min(int(model_config.get("options", {}).get("max_tokens", 8192)),
                                               NORMAL_DELIVERY_MAX_TOKENS),
                                delivery_reasoning_effort=NORMAL_DELIVERY_REASONING_EFFORT,
                                max_tool_calls=None if tools_exhausted and image_delivery_available else
                                0 if (tools_exhausted or repairing_output) and not pending_tools else NORMAL_TOOL_CALL_LIMIT,
                                stop_on_tool_budget=not tools_exhausted,
                                tool_timeout_seconds=attempt_timeout,
                                force_no_tools=tools_exhausted and not image_delivery_available,
                                delivery_only=tools_exhausted,
                                delivery_tool_names=('stage_web_image',) if image_delivery_available else (),
                                delivery_timeout_seconds=remaining,
                                tool_budget_state=tool_budget_state,
                                **({'input_channel': input_channel} if input_channel is not None else {}),
                            ))
                    except asyncio.TimeoutError:
                        if time.monotonic() >= delivery_deadline or (tools_exhausted and attempt_timer.expired()):
                            raise NormalAgentDeadlineError('本次模型回复超时，消息已保留，请稍后重试。') from None
                        if not attempt_timer.expired() and (tools_exhausted or time.monotonic() < exploration_deadline):
                            raise  # The provider or transport timed out before our stage deadline.
                        for key, value in attempt_usage.get('usage', {}).items():
                            totals[key] = totals.get(key, 0) + value
                        llm_api_calls += attempt_usage.get('llm_api_calls', 0)
                        used_tool_calls += max(attempt_usage.get('tool_call_count', 0), len(trace) - trace_before)
                        attempt_usage = {}
                        enter_delivery("exploration_deadline_exceeded")
                        continue
                    for key, value in (result.get("usage") or {}).items():
                        if type(value) in (int, float):
                            totals[key] = totals.get(key, 0) + value
                    llm_api_calls += max(0, int(result.get("llm_api_calls", 0)))
                    callback_attempts = len(trace) - trace_before
                    used_tool_calls += max(callback_attempts, int(result.get("tool_call_count", callback_attempts)))
                    if result.get("finish_reason") in {
                            "tool_budget_exhausted", "tool_time_budget_exhausted"}:
                        enter_delivery(str(result.get("finish_reason")),
                                       str(result.get("final_response") or ""))
                        continue
                    if result.get("finish_reason") != "completed":
                        raise NormalAgentError("Autonomous Harness turn did not complete")
                    format_error = ""
                    try:
                        if result.get('mode_selection_required'):
                            raise ValueError(AUTONOMOUS_NORMAL_TEXT['run_autonomous_turn_11'])
                        raw_reply = str(result.get("final_response") or "")
                        parsed_reply = close_complete_json(raw_reply)
                        json_closers_recovered = parsed_reply != raw_reply
                        if fallback_delivery is not None:
                            fallback_reply = json.loads(parsed_reply)
                            if isinstance(fallback_reply, dict):
                                parsed_reply = json.dumps({**fallback_reply, **fallback_delivery}, ensure_ascii=False)
                        if not internal_task and not getattr(request, '_normal_internal_proactive_trigger', False):
                            parsed_reply = keep_text_delivery(
                                parsed_reply, prompt_data['recent_raw_messages'], prompt_data['current_user_batch'],
                                speaker=speaker_character_id,
                                main=getattr(request, 'character_id', speaker_character_id),
                            )
                        shortcut = None if is_spirit_reply else getattr(business_tools, 'shortcut', None)
                        shortcut_validator = None
                        if shortcut and (shortcut.description or shortcut.story):
                            parsed_reply = shortcut.enforce_text_delivery(parsed_reply)
                            shortcut_validator = shortcut.error
                        source_verbatim = None
                        if source_copy is not None and (source_copy.attempted or source_copy.requested):
                            if ((not source_copy.attempted or source_copy.selection_required) and not tools_exhausted):
                                raise ValueError('先调用 read_copy_source 核验原文。')
                            source_plan = json.loads(parsed_reply)
                            source_verbatim = source_copy.prepare_delivery(source_plan, expected_count=expected_count)
                            if source_verbatim is not None:
                                parsed_reply = json.dumps(source_plan, ensure_ascii=False)
                                renderer_trace = {'status': 'direct_source', 'source_verbatim': True,
                                                  'source_url': source_copy.source,
                                                  'source_characters': len(source_verbatim)}
                        if uses_renderer and source_verbatim is None:
                            semantic_plan = normalize_semantic_plan(json.loads(parsed_reply))
                            packet_obj = semantic_plan.get('semantic_packet') if isinstance(semantic_plan, dict) else None
                            packet_state = packet_obj.get('state') if isinstance(packet_obj, dict) else None
                            extracted_emotion = _extract_emotional_carryover_state(packet_state)
                            if extracted_emotion is not None:
                                captured_emotional_state = extracted_emotion
                            turn_mode = (result.get('reply_renderer_context') or {}).get('interaction_mode')
                            if (turn_mode == 'virtual_roleplay' and isinstance(packet_obj, dict)
                                    and isinstance(packet_obj.get('physical_scene'), dict)):
                                captured_physical_scene = dict(packet_obj['physical_scene'])
                            planned_bubble_count = semantic_plan.get('bubble_count') if isinstance(semantic_plan, dict) else None
                            staged_attachments = (semantic_delivery_attachments(
                                **attachment_tools, bubble_count=planned_bubble_count)
                                if type(planned_bubble_count) is int else [])
                            reconcile_media_plan(semantic_plan, staged_attachments)
                            parsed_reply = json.dumps(semantic_plan, ensure_ascii=False)
                            layout = semantic_plan.get('reply_layout')
                            long_text = isinstance(layout, list) and 'long_text' in layout
                            render_budget = min(55.0 if long_text else 22.0, delivery_deadline - time.monotonic())
                            if render_budget <= 0:
                                raise NormalAgentDeadlineError('本次模型回复超时，消息已保留，请稍后重试。')
                            active_relationship = _relationship_execution_contract(
                                relationship_state_update or current_relationship_state)
                            writing_boundary = ''
                            if active_relationship['user_pressure_level'] == 'high' or active_relationship['relationship_stage'] in {
                                'broken_up', 'in_conflict', 'mutual_dislike', 'hurtful_dynamic'
                            }:
                                writing_boundary = active_relationship['fixed_rule']
                            group_chat = {}
                            if request is not None:
                                from .normal_speaker import group_chat_writer_context
                                group_chat = group_chat_writer_context(request)
                            render_context = {
                                **{key: value for key, value in prompt_data.items()
                                   if key not in {'recent_emotional_carryover', 'character_cognitive_meta'}},
                                **(result.get('reply_renderer_context') or {}),
                                'group_chat': group_chat,
                                'relationship_writing_boundary': writing_boundary,
                                'overlength_source_summary': ({
                                    'characters': source_copy.too_long, 'coverage': source_copy.summary_coverage,
                                } if source_copy and source_copy.too_long else None),
                                'approved_emoji_options': expressions.emoji_options,
                                'description_kind': getattr(shortcut, 'description_kind', None) if shortcut and shortcut.description else None,
                                'delivery_attachments': staged_attachments,
                            }
                            parsed_reply, renderer_trace = await render_semantic_reply(
                                parsed_reply, render_context, timeout_seconds=render_budget,
                                shortcut_validator=shortcut_validator)
                        delivery_metadata(parsed_reply)
                        preserve_text = renderer_trace.get('status') in {'rendered', 'direct_source'}
                        envelope, count = reply_envelope(parsed_reply, preserve_text=preserve_text,
                                                         source_quote=source_verbatim)
                        if count == 0 and shortcut_validator:
                            if error := shortcut_validator(json.loads(envelope)):
                                raise ValueError(error)
                        if fallback_constraints is not None:
                            if expected_count is not None and count != expected_count:
                                raise ValueError(f'本轮明确要求 {expected_count} 条消息，回退回复实际有 {count} 条。')
                            violation = reply_constraint_violation(envelope, fallback_constraints)
                            if violation:
                                raise ValueError('未满足 reply_text_constraints 中的输出约束：' + violation)
                        if renderer_trace.get('status') != 'rendered':
                            has_thought_part = any(
                                part.get('kind') == 'thought'
                                for bubble in json.loads(envelope).get('bubbles', ())
                                for part in bubble.get('parts', ())
                            )
                            if not is_spirit_reply and (
                                (shortcut and getattr(shortcut, 'description_kind', None) == 'thought')
                                or has_thought_part
                            ):
                                perspective = fallback_constraints or {}
                                active_thought_names = fallback_thought_names or thought_antecedent_names(
                                    {}, [],
                                    {
                                        'character_profile': character_profile,
                                        'recent_raw_messages': prompt_data.get('recent_raw_messages', []),
                                        'user_profile': user_profile,
                                        'group_chat': group_chat,
                                    },
                                )
                                if thought_perspective_issue(
                                        envelope, self_reference=perspective.get('description_self_reference', '我'),
                                        user_reference=perspective.get('description_user_reference', '你'),
                                        verbatim=perspective.get('verbatim', ()),
                                        **active_thought_names):
                                    raise ValueError(THOUGHT_PERSPECTIVE_FEEDBACK)
                            if media_issue := staged_media_reply_issue(
                                    envelope, prompt_data.get('delivery_attachments', []),
                                    (fallback_constraints or {}).get('verbatim', ()),
                                    user_rows=prompt_data['current_user_batch'], source_quote=source_verbatim):
                                if media_issue == 'staged_media_receipt':
                                    raise ValueError(ATTACHMENT_RECEIPT_FEEDBACK)
                                raise ValueError('附件已备好并单独发出，正文省略占位符和发送失败的说法。')
                        scene_patch = None
                        if scene_state is not None and not defer_state:
                            from .autonomous_scene_state import validate_patch
                            proposed_patch = json.loads(parsed_reply).get('scene_patch')
                            if proposed_patch is None and scene_state.get('fields'):
                                proposed_patch = {'reset': False, 'changes': {}}
                            scene_patch = validate_patch(proposed_patch,
                                {str(m['message_id']) for m in recent if m.get('message_id')} | set(source_times) |
                                {ref for field in scene_state.get('fields', {}).values()
                                 for ref in field.get('source_message_ids', [])},
                                initial=not scene_state.get('fields'), previous=scene_state.get('fields'))
                        if business_tools and hasattr(business_tools, 'finalize_delivery'):
                            delivery_data = json.loads(parsed_reply)
                            if source_verbatim is not None:
                                delivery_data['bubbles'] = json.loads(envelope)['bubbles']
                            delivery_data.pop(PRESERVE_REPLY_TEXT, None)
                            if preserve_text:
                                delivery_data[PRESERVE_REPLY_TEXT] = True
                            business_tools.finalize_delivery(delivery_data)
                    except SemanticRenderError as exc:
                        # Use the already-staged evidence in the ordinary delivery phase.
                        # Do not reopen exploration or repeat an executed operation.
                        renderer_trace = {'status': 'agent_fallback', 'model': REPLY_RENDERER_MODEL,
                                          'error_type': str(exc)}
                        uses_renderer = False
                        prompt_data.pop('reply_composition', None)
                        packet = semantic_plan['semantic_packet']
                        fallback_bubble_count = semantic_plan['bubble_count']
                        fallback_delivery = {key: semantic_plan[key] for key in ('voice_reply', 'reply_language')}
                        fallback_self_reference = description_self_reference(
                            packet.get('description_self_pronoun_evidence'), prompt_data['current_user_batch'], instruction)
                        fallback_character_name = (
                            (group_chat.get('current_speaker') or {}).get('name')
                            or _profile_character_name(prompt_data.get('character_profile'))
                        )
                        clean_verbatim = sanitize_unrequested_self_verbatim(
                            packet['verbatim'],
                            character_name=fallback_character_name,
                            self_reference=fallback_self_reference,
                            user_rows=prompt_data['current_user_batch'],
                            instruction=instruction,
                        )
                        packet['verbatim'] = clean_verbatim
                        fallback_constraints = {'verbatim': clean_verbatim, 'forbidden': packet['forbidden']}
                        slots = [part for bubble in semantic_plan['bubbles'] for part in bubble['parts']]
                        fallback_thought_names = thought_antecedent_names(packet, slots, render_context)
                        fallback_constraints['description_user_reference'] = description_user_reference(
                            packet.get('description_user_pronoun_evidence'), prompt_data['current_user_batch'], instruction,
                            display_name=(render_context.get('user_profile') or {}).get('display_name'))
                        if fallback_self_reference != '我':
                            fallback_constraints['description_self_reference'] = fallback_self_reference
                        if not long_text and prompt_data['reply_constraints'].get('required_sentence_count') == 1:
                            fallback_constraints['required_sentence_count'] = 1
                        fallback_constraints.update(reply_emoji_constraints(
                            packet, model_task['current_user_batch'], shortcut=bool(shortcut_validator),
                            approved_options=expressions.emoji_options,
                        ))
                        fallback_constraints['required'] = [
                            fact for bubble in semantic_plan['bubbles'] for part in bubble['parts']
                            for fact in part['required']
                        ]
                        prompt_data['delivery_attachments'] = staged_attachments
                        prompt_data['reply_text_constraints'] = fallback_constraints
                        planned_reply = json.dumps(semantic_plan, ensure_ascii=False)
                        enter_delivery('semantic_renderer_unavailable', planned_reply)
                        prompt_data['previous_attempt'] = {'reply': planned_reply, 'tool_attempts': list(trace)}
                        prompt_data['completion_feedback'] += (
                            '\n本轮本地表达未能交付。根据已完成的工作和语义包，'
                            '直接使用原有 parts[].text 协议交付最终回复。沿用已决定的语音和语言，用户补充要求时按最新要求处理。'
                            '遵守 reply_text_constraints 中的'
                            '必传事实、逐字保留和 emoji_options。选一个批准的 Emoji 候选原样使用；没有候选时正文不用额外 Emoji。emoji_verbatim 中的原话须逐字保留。'
                            'required_sentence_count 为 1 时只说一句完整台词。正文默认角色用我，用户用你。括号及纯描写中若有 description_self_reference 或 description_user_reference，按指定人称写。真正第三者用自己的姓名或人称，引用保留原文。'
                            'forbidden.literal 是避词提示，结合语境使用；forbidden.semantic 说明要避免的意思。'
                            'optional 两档仍可省略。直接写角色能做的动作，用户没问身体结构或动作原理时省略相关解释。')
                        if shortcut and getattr(shortcut, 'description_kind', None) == 'thought' and fallback_self_reference == '我':
                            prompt_data['completion_feedback'] += '\n' + THOUGHT_PERSPECTIVE_FEEDBACK
                        if staged_attachments:
                            from .WriterPrompts import OUTBOUND_MEDIA_FACTS
                            prompt_data['completion_feedback'] += (
                                '\n' + OUTBOUND_MEDIA_FACTS.replace('delivery.attachments', 'delivery_attachments'))
                        if long_text:
                            prompt_data['completion_feedback'] += '\n本轮长文写作未完成，请用普通气泡说明当前情况，省略未完成的正文。'
                        continue
                    except NormalAgentDeadlineError:
                        raise
                    except (NormalAgentError, ValueError, TypeError) as exc:
                        format_error = str(exc)
                    if not format_error:
                        old_count = (planned_bubble_count if renderer_trace.get('status') in {'rendered', 'no_text'}
                                     else fallback_bubble_count)
                        if type(old_count) is int:
                            reanchor_semantic_delivery(**attachment_tools, old_count=old_count, new_count=count)
                        return {**result, "usage": totals, "llm_api_calls": llm_api_calls,
                                "scene_patch": scene_patch,
                                "tool_call_count": used_tool_calls,
                                "envelope": envelope, "bubble_count": count, "required_bubble_count": expected_count, "tool_trace": trace,
                                "input_message_ids": [m.get("message_id") for m in window + batch],
                                "memory_store": memory_store, "relationship_state_update": relationship_state_update,
                                "emotional_state": captured_emotional_state,
                                "foreground_physical_scene": captured_physical_scene,
                                "image_observation": json.loads(envelope).get('image_observation'),
                                "reply_dedup_report": {"status": "agent_owned"}, "reply_dedup_repairs": 0,
                                "json_closers_recovered": json_closers_recovered,
                                "reply_renderer": renderer_trace,
                                **({"fast_path": fast_trace} if fast_trace else {}),
                                "followup_decision": getattr(business_tools, 'followup_decision', None),
                                "memory_completion_repairs": 0,
                                "output_format_repairs": format_repairs, "sticker_completion_repairs": 0,
                                "automatic_retries": automatic_retries}
                    # Schema-only repair needs the existing draft and evidence,
                    # not a second round of retrieval or already-staged writes.
                    # Pending required operations and new input keep tools open.
                    repairing_output = True
                    if attempt >= 3:
                        raise NormalAgentError(format_error)
                    format_repairs += 1
                    prompt_data["previous_attempt"] = {
                        "reply": result.get("final_response", ""), "tool_attempts": list(trace),
                    }
                    prompt_data["verified_observations"] = list(observations)
                    prompt_data["completion_feedback"] = (
                        "最终输出无法交付：" + format_error + AUTONOMOUS_NORMAL_TEXT['prompt_data_completion_feedback_1'])
                raise NormalAgentError("Autonomous Harness did not satisfy completion requirements")
            except Exception as exc:
                if getattr(exc, 'retryable', True) is False or recovery_attempt:
                    raise
                # Recover within this task, before any reply/business commit.
                # Model failures retain one recovery attempt; elapsed delivery time is not a failure.
                partial = getattr(exc, 'harness_usage', {}) or attempt_usage
                for key, value in partial.get('usage', {}).items():
                    totals[key] = totals.get(key, 0) + value
                llm_api_calls += partial.get('llm_api_calls', 0)
                used_tool_calls += max(partial.get('tool_call_count', 0), len(trace) - trace_before) if partial else 0
                attempt_usage = {}
                trace_before = len(trace)
                automatic_retries = 1
                from .agent_logging import announce_retry
                await announce_retry(exc, automatic_retries)
                if relationship_state_update is not None:
                    prompt_data['relationship_state'] = _prompt_relationship_state(relationship_state_update)
                    prompt_data['relationship_execution_contract'] = _relationship_execution_contract(relationship_state_update)
                prompt_data['verified_observations'] = list(observations)
                prompt_data['previous_attempt'] = {
                    'reply': str(getattr(exc, 'partial_reply', '') or ''), 'tool_attempts': list(trace)}
                degraded = tools_exhausted or time.monotonic() >= exploration_deadline
                if degraded:
                    # One controlled degraded retry: same task, same facts, same
                    # preferences, same already-executed operations, less input.
                    prompt_data = _degraded_prompt_data(prompt_data)
                    tools_exhausted = True
                    repairing_output = True
                    tool_budget_state.pop('delivery_deadline', None)
                    tool_budget_state['delivery_started'] = True
                else:
                    prompt_data['automatic_retry'] = {'attempt': 1, 'maximum': 1}
                    prompt_data['completion_feedback'] = (
                        AUTONOMOUS_NORMAL_TEXT['prompt_data_completion_feedback_2']
                        + (str(exc) if isinstance(exc, NormalAgentError) else AUTONOMOUS_NORMAL_TEXT['prompt_data_completion_feedback_4']))
    except BaseException as exc:
        partial = getattr(exc, 'harness_usage', {}) or attempt_usage
        for key, value in partial.get('usage', {}).items():
            totals[key] = totals.get(key, 0) + value
        llm_api_calls += partial.get('llm_api_calls', 0)
        used_tool_calls += max(partial.get('tool_call_count', 0), len(trace) - trace_before) if partial else 0
        if memory_store is not None:
            memory_store.discard()
        raise
    finally:
        if usage_sink is not None:
            usage_sink({'usage': totals, 'llm_api_calls': llm_api_calls, 'tool_call_count': used_tool_calls,
                        'tool_trace': trace, 'automatic_retries': automatic_retries,
                        'incomplete': bool(__import__('sys').exc_info()[0])})


async def run_autonomous_turn(*, messages, character_profile, environment, model_config,
                              scene_state=None,
                              recent_emotional_carryover=None, character_cognitive_meta=None,
                              memory_store=None, history_reader=None, legacy_memory_reader=None,
                              current_image_blocks=None, sticker_tools=None, speaker_character_id=None, web_search_tools=None,
                              calendar_memory=None, memory_fragments=None, relationship_context=None, relationship_updater=None,
                              source_reader=None, prior_image_reader=None, user_avatar_reader=None, history_image_tools=None,
                              web_image_tools=None, group_history_reader=None, voice_available=None,
                              business_tools=None, usage_sink=None, input_channel=None, retrieval_progress=None,
                              personal_preferences="", agent_language_style=None, harness_runner=run_harness_turn, deadline=None, internal_task=None,
                              defer_state=False, allow_fast_path=False, user_profile=None):
    """Produce a reply and drafts; only the successful-delivery layer may commit."""
    try:
        return await _run_autonomous_turn(
            scene_state=scene_state, internal_task=internal_task, defer_state=defer_state,
            allow_fast_path=allow_fast_path, user_profile=user_profile,
            recent_emotional_carryover=recent_emotional_carryover,
            character_cognitive_meta=character_cognitive_meta,
            messages=messages, character_profile=character_profile, environment=environment,
            personal_preferences=personal_preferences, agent_language_style=agent_language_style,
            model_config=model_config, memory_store=memory_store, history_reader=history_reader,
            legacy_memory_reader=legacy_memory_reader, current_image_blocks=current_image_blocks,
            sticker_tools=sticker_tools, speaker_character_id=speaker_character_id, harness_runner=harness_runner,
            web_search_tools=web_search_tools,
            calendar_memory=calendar_memory, relationship_context=relationship_context,
            memory_fragments=memory_fragments,
            relationship_updater=relationship_updater,
            source_reader=source_reader, prior_image_reader=prior_image_reader,
            user_avatar_reader=user_avatar_reader, history_image_tools=history_image_tools,
            web_image_tools=web_image_tools, business_tools=business_tools, usage_sink=usage_sink,
            group_history_reader=group_history_reader, voice_available=voice_available,
            input_channel=input_channel,
            retrieval_progress=retrieval_progress,
            deadline=deadline,
        )
    except BaseException:
        if web_image_tools is not None:
            web_image_tools.discard()
        if memory_store is not None:
            memory_store.discard()
        raise
