"""App integration for autonomous normal turns; delivery stays in the existing channel."""
from __future__ import annotations
from .Prompts import AUTONOMOUS_SERVICE_TEXT

from contextlib import closing
from dataclasses import asdict
from datetime import datetime, timezone
import asyncio
import json
import os
import sqlite3
import time
from types import SimpleNamespace


EMOTIONAL_CARRYOVER_MAX_AGE_HOURS = 12.0
EMOTIONAL_CARRYOVER_FRESH_MINUTES = 360
_ESTABLISHED_ROMANTIC_STAGES = frozenset({"flirting", "committed_partner", "intimate_partner"})
_NEUTRAL_EMOTION_LABELS = frozenset({"", "neutral", "none"})
_NORMAL_EMOTION_STATE_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS normal_emotion_state (
    username TEXT NOT NULL,
    character_id TEXT NOT NULL,
    conversation_id TEXT NOT NULL,
    period_key TEXT NOT NULL,
    baseline_json TEXT DEFAULT '{}',
    reactive_json TEXT DEFAULT '{}',
    emotion_blend TEXT DEFAULT '',
    updated_ms INTEGER DEFAULT 0,
    PRIMARY KEY(username, character_id, conversation_id)
)
"""


def _resolve_emotion_period_key(client_context=None) -> str:
    try:
        from .emotion_state import period_key
        return str(period_key(client_context))
    except Exception:
        return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def load_recent_emotional_carryover(
    db_path,
    username: str,
    character_id: str,
    conversation_id: str,
    *,
    now_ms: int | None = None,
    max_age_hours: float = EMOTIONAL_CARRYOVER_MAX_AGE_HOURS,
) -> dict | None:
    """Read recent short-term emotional carryover without resetting across period boundaries."""
    if not db_path or not username or not character_id or not conversation_id:
        return None
    db_path_str = str(db_path)
    if not os.path.exists(db_path_str):
        return None
    current_ms = int(time.time() * 1000) if now_ms is None else int(now_ms)
    max_age_ms = max(0, int(float(max_age_hours) * 3600 * 1000))
    try:
        with closing(sqlite3.connect(db_path_str, timeout=1.0)) as conn:
            conn.execute("PRAGMA busy_timeout = 500")
            row = conn.execute(
                """SELECT period_key, baseline_json, reactive_json, emotion_blend, updated_ms
                   FROM normal_emotion_state
                   WHERE username=? AND character_id=? AND conversation_id=?""",
                (username, character_id, conversation_id),
            ).fetchone()
    except Exception:
        return None
    if not row:
        return None
    try:
        updated_ms = int(row[4] or 0)
    except (TypeError, ValueError):
        return None
    if updated_ms <= 0:
        return None
    elapsed_ms = current_ms - updated_ms
    if elapsed_ms < -60_000 or elapsed_ms > max_age_ms:
        return None
    elapsed_ms = max(0, elapsed_ms)
    try:
        reactive = json.loads(row[2] or "{}")
    except Exception:
        reactive = {}
    if not isinstance(reactive, dict):
        reactive = {}
    emotion_blend = str(row[3] or "").strip()
    raw_emotion = str(reactive.get("recent_emotion") or reactive.get("label") or emotion_blend or "").strip()
    emotion = "" if raw_emotion.lower() in _NEUTRAL_EMOTION_LABELS else raw_emotion[:300]
    inner_stance = str(reactive.get("inner_stance") or "").strip()[:180]
    if not emotion and not inner_stance:
        return None
    minutes_ago = max(0, int(elapsed_ms // 60_000))
    return {
        "emotion": emotion,
        "inner_stance": inner_stance,
        "updated_at": datetime.fromtimestamp(updated_ms / 1000, tz=timezone.utc).isoformat(),
        "updated_at_ms": updated_ms,
        "minutes_ago": minutes_ago,
        "carryover_strength": "fresh" if minutes_ago <= EMOTIONAL_CARRYOVER_FRESH_MINUTES else "fading",
        "unresolved": bool(reactive.get("unresolved", True)),
    }


def save_recent_emotional_carryover(
    db_path,
    username: str,
    character_id: str,
    conversation_id: str,
    emotional_state: dict | None,
    *,
    client_context=None,
    now_ms: int | None = None,
) -> bool:
    """Persist short-term emotional carryover into normal_emotion_state without schema changes."""
    if not db_path or not username or not character_id or not conversation_id or not isinstance(emotional_state, dict):
        return False
    emotion = str(emotional_state.get("emotion") or "").strip()[:300]
    inner_stance = str(emotional_state.get("inner_stance") or "").strip()[:180]
    if not emotion and not inner_stance:
        return False
    updated_ms = int(time.time() * 1000) if now_ms is None else int(now_ms)
    period = _resolve_emotion_period_key(client_context)
    reactive_payload = {
        "label": emotion or "lingering",
        "recent_emotion": emotion,
        "inner_stance": inner_stance,
        "updated_at_ms": updated_ms,
        "unresolved": bool(emotional_state.get("unresolved", True)),
        "source": "autonomous_turn",
    }
    blend = emotion[:900] if emotion else inner_stance[:900]
    try:
        with closing(sqlite3.connect(str(db_path), timeout=2.0)) as conn, conn:
            conn.execute("PRAGMA busy_timeout = 500")
            conn.execute(_NORMAL_EMOTION_STATE_TABLE_SQL)
            conn.execute(
                """INSERT INTO normal_emotion_state
                       (username, character_id, conversation_id, period_key,
                        baseline_json, reactive_json, emotion_blend, updated_ms)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                   ON CONFLICT(username, character_id, conversation_id) DO UPDATE SET
                       period_key=excluded.period_key,
                       reactive_json=excluded.reactive_json,
                       emotion_blend=excluded.emotion_blend,
                       updated_ms=excluded.updated_ms
                   WHERE excluded.updated_ms >= normal_emotion_state.updated_ms""",
                (
                    username,
                    character_id,
                    conversation_id,
                    period,
                    "{}",
                    json.dumps(reactive_payload, ensure_ascii=False),
                    blend,
                    updated_ms,
                ),
            )
        return True
    except Exception:
        return False


def _annotate_relationship_context(relationship_context):
    """Attach precedence flags for established romantic stages and delayed relationship_page summaries."""
    if not isinstance(relationship_context, dict):
        return relationship_context
    stage = str(relationship_context.get("relationship_stage") or "").strip().lower()
    has_page = isinstance(relationship_context.get("relationship_page"), dict) and bool(
        relationship_context["relationship_page"]
    )
    if stage not in _ESTABLISHED_ROMANTIC_STAGES and not has_page:
        return relationship_context
    annotated = dict(relationship_context)
    if stage in _ESTABLISHED_ROMANTIC_STAGES:
        annotated["authoritative_current_relationship"] = True
        annotated["overrides_profile_single_status"] = True
    if has_page:
        annotated["relationship_page_is_delayed_background"] = True
        annotated["recent_messages_and_scene_override_relationship_page"] = True
    return annotated


def agent_planner_result(defaults, result, relationship_context=None, relationship_decision=None):
    controlled = dict(relationship_decision or {})
    if not controlled.get('relationship_stage'):
        controlled['relationship_stage'] = (relationship_context or {}).get('relationship_stage', '')
    return {**defaults, **controlled, 'bubble_count':result['bubble_count'],
        'speech_activity':45, 'action_style':'plain_text', 'should_ask_question':False,
        'voice_reply':{'enabled':False},
        'speech_reason':json.loads(result['envelope']).get('no_reply_reason','autonomous_agent_reply')}


def default_agent_delivery_result():
    return {
        "reply_language": {"language": "auto", "reason": "Agent decision"},
        "voice_reply": {"enabled": False, "reason": "Agent decision"},
        "bubble_count": 1,
        "speech_activity": 45,
        "action_style": "plain_text",
        "should_ask_question": False,
    }


def _merge_trusted_history(trusted_rows, request_rows):
    """Keep authoritative history plus the complete unsaved user suffix.

    A client snapshot cannot overwrite persisted text or reintroduce earlier
    gaps before the last synchronized message as if they were fresh input.
    Pending messages remain usable input, never trusted memory evidence.
    """
    trusted_ids = {str(row["message_id"]) for row in trusted_rows if row.get("message_id")}
    last_boundary = -1
    for index, row in enumerate(request_rows):
        if row.get("role") == "assistant" or str(row.get("message_id") or "") in trusted_ids:
            last_boundary = index
    pending = [row for row in request_rows[last_boundary + 1:] if row.get("role") == "user"]
    return [*trusted_rows, *pending]


async def prepare_autonomous_request(request, model_config, *, profile, environment,
                                     realtime_environment="", image_urls, authenticated_username=None):
    from .agent_logging import logged_normal
    return await logged_normal(_bounded_autonomous_request)(request, model_config,
        profile=profile, environment=environment,
        realtime_environment=realtime_environment, image_urls=image_urls,
        authenticated_username=authenticated_username)


async def _bounded_autonomous_request(*args, **kwargs):
    # Explicit cancellation still performs draft cleanup and usage settlement.
    return await _prepare_autonomous_request(*args, **kwargs)


async def _prepare_autonomous_request(request, model_config, *, profile, environment,
                                      realtime_environment="", image_urls, authenticated_username=None):
    from .agent_logging import outcome, error_data, snapshot
    from .harness_runtime import MODEL
    selected_model = str(model_config.get('model_name') or MODEL)
    from .. import config
    from ..agent_memory.store import AgentMemoryStore
    from ..agent_memory.jobs import configure
    from .autonomous_history import read_history
    from .autonomous_normal import NORMAL_RECENT_ROUNDS, run_autonomous_turn, visible_messages
    from .autonomous_prompt_skills import run_skill_turn
    from .character import load_character_from_db, build_character_profile_prompt_block
    from .normal_speaker import effective_speaker_character_id, agent_speaker_context
    from .autonomous_stickers import make_sticker_tools
    from .autonomous_web_search import SearxngSearch
    from .autonomous_web_images import WebImageTools, recent_web_image_source_urls
    from ..agent_memory.calendar_context import build_calendar_context
    from ..agent_memory.relationship import normalize_decision, project as project_relationship, stage_agent_decision

    speaker = effective_speaker_character_id(request) or request.character_id
    reply_batch = getattr(request, '_normal_reply_batch', None)
    environment += '\n' + agent_speaker_context(request)
    from ..db.settings_dao import SettingsDAO
    from ..db.database import get_database
    from .personal_preferences import custom_preferences_prompt, sexual_language_style
    preference_settings = await SettingsDAO(get_database()).load_settings(request.username) if request.username else {}
    preferences = custom_preferences_prompt(preference_settings, speaker, 'normal')
    agent_language_style = sexual_language_style(preference_settings, speaker, 'normal')
    history = visible_messages(request.messages)
    trusted_rows = []
    if request.username and request.conversation_id:
        # Include one possible already-persisted current user batch; the Agent
        # separates it and retains twenty preceding complete exchanges.
        trusted_rows = await read_history(config.DB_PATH, username=request.username,
            character_id=request.character_id, conversation_id=request.conversation_id,
            round_limit=(30 if speaker != request.character_id else NORMAL_RECENT_ROUNDS + 1))
        history = _merge_trusted_history(visible_messages(trusted_rows), history)
    if reply_batch is not None:
        pending = [row for row in history if row['role'] == 'user' and row.get('message_id') in reply_batch.input_ids]
        pending_ids = {row['message_id'] for row in pending}
        history = [row for row in history if row.get('message_id') not in pending_ids] + pending
    if speaker != request.character_id:
        from ..agent_memory.participants import group_scene_rows
        history = group_scene_rows(history, main_character_id=request.character_id, speaker_character_id=speaker)
        shared_ids = {row.get('message_id') for row in history}
        trusted_rows = [row for row in trusted_rows if row.get('message_id') in shared_ids]
    from .normal_speaker import group_chat_writer_context
    group_chat_ctx = group_chat_writer_context(request)
    if group_chat_ctx:
        from .autonomous_normal import _backfill_group_speakers
        history = _backfill_group_speakers(history, group_chat_ctx)
    from .autonomous_delivery import agent_delivery_guidance, voice_delivery_capability
    environment += '\n' + agent_delivery_guidance(history, speaker=speaker, main=request.character_id)
    request._normal_voice_available = await asyncio.to_thread(voice_delivery_capability, request.username, speaker)
    store = None
    scene_store = None
    memory_enabled = getattr(request, "memory_enabled", True) is not False
    if request.username:
        await asyncio.to_thread(configure, config.DB_PATH, request.username, speaker, memory_enabled)
        if speaker != request.character_id:
            await asyncio.to_thread(configure, config.DB_PATH, request.username, request.character_id, memory_enabled)
    if memory_enabled and request.username and request.conversation_id:
        from ..agent_memory.participants import grant_turn
        await asyncio.to_thread(grant_turn, config.DB_PATH, username=request.username,
            main_character_id=request.character_id, speaker_character_id=speaker,
            conversation_id=request.conversation_id,
            message_ids=[m['message_id'] for m in trusted_rows if m.get('message_id')])
        store = AgentMemoryStore(config.DB_PATH, username=request.username, character_id=speaker,
                                conversation_id=request.conversation_id, allowed_sources=[])
        store.allow_visible_sources(str(m["message_id"]) for m in trusted_rows if m.get("message_id"))
        if speaker != request.character_id:
            scene_store = AgentMemoryStore(config.DB_PATH, username=request.username, character_id=request.character_id,
                                           conversation_id=request.conversation_id, allowed_sources=[])
            scene_store.allow_visible_sources(str(m["message_id"]) for m in trusted_rows if m.get("message_id"))
        else:
            scene_store = store
    request._autonomous_memory_store = store
    request._autonomous_scene_store = scene_store
    import os
    request._defer_reply_state = store is not None and os.getenv("PONYCHAT_DEFER_REPLY_STATE", "1") == "1"

    async def older(**arguments):
        if speaker != request.character_id:
            from ..agent_memory.participants import read_group_experience
            return await asyncio.to_thread(read_group_experience, config.DB_PATH,
                username=request.username, character_id=speaker,
                conversation_id=request.conversation_id, **arguments)
        rows = await read_history(config.DB_PATH, username=request.username, character_id=request.character_id,
                                  conversation_id=request.conversation_id, **arguments)
        if store:
            await asyncio.to_thread(grant_turn, config.DB_PATH, username=request.username,
                main_character_id=request.character_id, speaker_character_id=speaker,
                conversation_id=request.conversation_id, message_ids=[m['message_id'] for m in rows])
        return rows

    async def originals(**arguments):
        from ..agent_memory.participants import read_sources
        return await asyncio.to_thread(read_sources, config.DB_PATH, username=request.username,
                                       character_id=speaker, **arguments)

    async def group_experience(**arguments):
        from ..agent_memory.participants import read_group_experience
        return await asyncio.to_thread(read_group_experience, config.DB_PATH,
                                       username=request.username, character_id=speaker, **arguments)

    if store is not None:
        environment += (AUTONOMOUS_SERVICE_TEXT['prepare_autonomous_request_1'])

    async def legacy(query='', offset=0):
        from ..agent_memory.legacy import read_legacy
        return await asyncio.to_thread(read_legacy, config.DB_PATH, request.username, speaker, query, offset=offset)

    async def prior_images():
        from .image_context_store import get_last_n_for_injection
        entries = await get_last_n_for_injection(request.username, request.character_id, request.conversation_id)
        request._autonomous_prior_image_used = bool(entries)
        return {'images':[asdict(entry) for entry in entries], 'note':AUTONOMOUS_SERVICE_TEXT['prior_images_1']}

    from .history_image_tools import HistoryImageTools, IMAGE_SOURCE_RULE
    history_image_tools = HistoryImageTools(config.DB_PATH, username=request.username,
        character_id=request.character_id, conversation_id=request.conversation_id,
        allowed_message_ids=[row['message_id'] for row in history if row.get('message_id')]
        if speaker != request.character_id else None)

    from .autonomous_images import CURRENT_IMAGE_GUIDANCE, read_user_avatar, resolve_harness_image_blocks

    async def user_avatar():
        return await read_user_avatar(config.DB_PATH, authenticated_username)

    can_read_avatar = (authenticated_username and authenticated_username == request.username
                       and model_config.get("supports_vision")
                       and not getattr(request, "_normal_internal_proactive_trigger", False))
    current_image_blocks = await resolve_harness_image_blocks(image_urls, config.DB_PATH)
    environment += '\n' + IMAGE_SOURCE_RULE
    environment += '\n' + CURRENT_IMAGE_GUIDANCE
    if image_urls and not current_image_blocks:
        environment += AUTONOMOUS_SERVICE_TEXT['prepare_autonomous_request_2']

    stickers = make_sticker_tools(username=request.username, character_id=speaker,
                                 profile=profile, recent_messages=history)
    from .autonomous_shortcuts import ShortcutContract
    from .autonomous_business import BusinessTools
    from ..proactive_settings import load_proactive_settings
    from .normal_nonstream import _normal_stage3_handoff_candidates
    shortcut = ShortcutContract(history, profile, speaker=speaker, main=request.character_id)
    request._normal_shortcut_no_auxiliary = shortcut.description or shortcut.story
    web_search = SearxngSearch()
    sent_web_image_sources = (await asyncio.to_thread(
        recent_web_image_source_urls, config.DB_PATH, request.conversation_id)
        if request.username and request.conversation_id else set())
    web_images = WebImageTools(web_search, username=request.username,
        excluded_source_urls=sent_web_image_sources) if (request.username and not request._normal_shortcut_no_auxiliary
        and getattr(request, "_supports_web_image_receipts", False)) else None
    business = BusinessTools(request, history, shortcut, await load_proactive_settings(request.username),
                             _normal_stage3_handoff_candidates(request, current_character_id=speaker))
    if speaker != request.character_id:
        from .normal_speaker import ensure_guest_private_context
        private = await ensure_guest_private_context(request)
        private_messages = visible_messages(private.get('messages', []))[-10:]
        environment += AUTONOMOUS_SERVICE_TEXT['prepare_autonomous_request_3'] + json.dumps(private_messages, ensure_ascii=False)
        if store:
            store.allow_visible_sources(m['message_id'] for m in private_messages if m.get('message_id'))
    if getattr(request, '_normal_internal_proactive_trigger', False):
        environment += AUTONOMOUS_SERVICE_TEXT['prepare_autonomous_request_4'] + str(getattr(request, '_normal_proactive_fact_priority_context', '') or '')
    from .autonomous_transaction import install_memory_transaction
    install_memory_transaction(request, store, business)
    def usage_sink(value):
        request._autonomous_attempt_usage = value
    try:
        calendar_memory = await asyncio.to_thread(build_calendar_context, store) if store is not None else None
        from ..agent_memory.fragment_context import build_fragment_context
        memory_fragments = await asyncio.to_thread(build_fragment_context, store) if store is not None else None
        from .autonomous_scene_state import load_scene
        scene_state = await asyncio.to_thread(load_scene, scene_store) if scene_store is not None else None
        relationship_context = (await asyncio.to_thread(project_relationship, config.DB_PATH, request.username, speaker)
                                if request.username and speaker else None)
        effective_relationship_context = _annotate_relationship_context(relationship_context)
        from ..agent_memory.relationship_control import control, effective_decision
        current_relationship = normalize_decision(relationship_context)
        try:
            recent_emotional_carryover = (
                await asyncio.to_thread(
                    load_recent_emotional_carryover,
                    config.DB_PATH,
                    request.username,
                    speaker,
                    request.conversation_id,
                )
                if request.username and speaker and request.conversation_id
                else None
            )
        except Exception:
            recent_emotional_carryover = None

        pending_relationship = None

        async def update_relationship(arguments):
            nonlocal pending_relationship
            decision = normalize_decision(arguments, strict=True)
            update = stage_agent_decision(
                store,
                decision,
                source_message_ids=arguments.get('source_message_ids') or [],
                occurred_at=str(arguments.get('occurred_at') or ''),
                pending=pending_relationship,
            )
            if update.get('staged'):
                pending_relationship = update
            if request.username and speaker:
                selection = await asyncio.to_thread(control, config.DB_PATH, request.username, speaker)
                update['relationship_state'] = effective_decision(update['relationship_state'], selection)
            return update

        character = await asyncio.to_thread(load_character_from_db, request.username, speaker)
        from .character import build_character_cognitive_meta, character_profile_reference_guidance
        home_profile = build_character_profile_prompt_block(character or {}, include_guidance=False)
        character_cognitive_meta = build_character_cognitive_meta(character or {}) or None
        # Search creator-authored facts, not the legacy prompt's generated
        # anatomy and operating instructions. Official references are already
        # resolved by load_character_from_db.
        reference_profile = '\n\n'.join(filter(None, (home_profile, (character or {}).get('prompt'))))
        from .autonomous_live_input import install_live_input
        input_channel = install_live_input(request, history, profile, speaker, store, business)
        async def retrieval_progress(tool, acknowledgement):
            await reply_batch.begin_retrieval(request, tool, acknowledgement)

        result = await run_skill_turn(run_autonomous_turn, home_profile=home_profile,
            realtime_environment=realtime_environment,
            user_background=getattr(request, '_normal_user_background', {}),
            input_channel=input_channel,
            retrieval_progress=retrieval_progress if reply_batch is not None else None,
            reference_guidance=character_profile_reference_guidance(character or {}),
            messages=history, character_profile=reference_profile or profile, environment=environment,
            personal_preferences=preferences, agent_language_style=agent_language_style,
            model_config=model_config, memory_store=store, history_reader=older, legacy_memory_reader=legacy,
            source_reader=originals, prior_image_reader=prior_images if speaker == request.character_id else None,
            user_avatar_reader=user_avatar if can_read_avatar else None,
            history_image_tools=history_image_tools, business_tools=business, usage_sink=usage_sink,
            group_history_reader=group_experience if store is not None else None,
            current_image_blocks=current_image_blocks,
            sticker_tools=None if request._normal_shortcut_no_auxiliary else stickers,
            speaker_character_id=speaker, web_search_tools=web_search, web_image_tools=web_images,
            calendar_memory=calendar_memory, relationship_context=effective_relationship_context,
            memory_fragments=memory_fragments,
            scene_state=scene_state, voice_available=request._normal_voice_available,
            recent_emotional_carryover=recent_emotional_carryover,
            character_cognitive_meta=character_cognitive_meta,
            defer_state=request._defer_reply_state, allow_fast_path=True,
            relationship_updater=update_relationship)
    except BaseException as exc:
        live = getattr(request, '_normal_live_turn', None)
        if live is not None:
            live.close_failed_input()
        if web_images:
            web_images.discard()
        if scene_store is not None and scene_store is not store:
            scene_store.discard()
        if store is not None:
            store.discard()
        attempt = getattr(request, '_autonomous_attempt_usage', {'incomplete':True})
        request._autonomous_usage = attempt.get('usage', {}) if isinstance(attempt, dict) else {}
        request._autonomous_llm_calls = attempt.get('llm_api_calls', 0) if isinstance(attempt, dict) else 0
        request._autonomous_tool_calls = attempt.get('tool_call_count', 0) if isinstance(attempt, dict) else 0
        request._autonomous_billable = attempt.get('billable', True) is not False if isinstance(attempt, dict) else True
        await settle_autonomous_usage(request, request.username)
        from ..utils import save_chat_debug_log
        await asyncio.shield(save_chat_debug_log(request.username, speaker, 'normal', selected_model,
            snapshot({**attempt, 'status': outcome(exc),
             'error': error_data(exc), 'usage_scope': 'summary'}),
            'NORMAL_AGENT_FAILED_USAGE', params=request._agent_log_params))
        raise
    finally:
        from ..agent_memory.usage import record
        try:
            await asyncio.shield(asyncio.to_thread(record, config.DB_PATH, request.username or '', speaker,
                'foreground', getattr(request, '_autonomous_attempt_usage', {'incomplete':True})))
        except Exception as exc:
            config.logger.warning('[AutonomousChat] operational usage record failed: %s', type(exc).__name__)
    request._autonomous_harness = True
    request._autonomous_scene_snapshot = scene_state
    request._autonomous_scene_patch = result.get('scene_patch')
    foreground_scene = result.get('foreground_physical_scene')
    if (scene_store is not None and request._autonomous_scene_patch is None
            and result.get('interaction_mode') == 'virtual_roleplay'
            and isinstance(foreground_scene, dict)):
        from .autonomous_scene_state import is_location_transition
        if is_location_transition(scene_state, foreground_scene):
            from .autonomous_contracts import user_batch as _fg_user_batch
            fg_user_ids = [str(m['message_id']) for m in _fg_user_batch(history) if m.get('message_id')]
            request._autonomous_foreground_scene_sync = {
                'physical_scene': foreground_scene,
                'source_message_ids': fg_user_ids,
                'interaction_mode': 'virtual_roleplay',
            }
    emotional_state = result.get('emotional_state')
    if isinstance(emotional_state, dict) and (emotional_state.get('emotion') or emotional_state.get('inner_stance')):
        request._autonomous_emotional_state = {**emotional_state, 'updated_at_ms': int(time.time() * 1000)}
        request._autonomous_emotion_scope = (
            config.DB_PATH,
            request.username,
            speaker,
            request.conversation_id,
            getattr(request, 'client_context', None),
        )
    if request._defer_reply_state:
        from .autonomous_normal import _explicit_memory_request
        from .autonomous_contracts import user_batch
        batch = user_batch(history)
        batch_ids = {m.get('message_id') for m in batch}
        context = [m for m in history if m.get('message_id') not in batch_ids][-24:] + batch
        request._post_reply_state_payload = {
            'messages': context, 'profile': reference_profile or profile,
            'bubble_count': result['bubble_count'],
            'interaction_mode': result.get('interaction_mode'),
            'scene_character_id': request.character_id,
            'emotional_state': getattr(request, '_autonomous_emotional_state', None),
            'required_memory_ids': [m['message_id'] for m in batch if m.get('message_id')
                and _explicit_memory_request(str(m.get('content') or ''))],
            'description': bool(business.shortcut.description),
            'dead': bool(business.lifecycle or getattr(request, '_normal_dead_spirit_reply', False)),
            'request_flags': {key: getattr(request, key, default) for key, default in (
                ('_normal_speaker_character_id', speaker), ('_normal_speaker_character_name', ''),
                ('_normal_speaker_is_guest', False), ('_normal_internal_proactive_trigger', False),
                ('_normal_dead_spirit_reply', False), ('_is_new_contact_opening', False),
                ('_scheduled_followup_chain_id', ''), ('_scheduled_followup_chain_count', 0))}}
    request._autonomous_usage = result.get("usage", {})
    request._autonomous_llm_calls = result.get("llm_api_calls", 0)
    request._autonomous_tool_calls = result.get("tool_call_count", 0)
    request._autonomous_billable = result.get("billable", True) is not False
    # Settle before the delivery boundary: a newer user message can supersede
    # this generated answer before SSE starts, but its model calls still occurred.
    await settle_autonomous_usage(request, request.username)
    stickers.apply_to_request(request, result['bubble_count'])
    history_image_tools.apply_to_request(request, result['bubble_count'])
    if web_images:
        web_images.apply_to_request(request, result['bubble_count'])
    request._autonomous_memory_store = store
    request._autonomous_llm_response = SimpleNamespace(text=result["envelope"], reasoning="",
                                                       raw_response={"usage": result.get("usage", {})})
    if (current_image_blocks or getattr(request, '_autonomous_live_image_count', 0)) and result.get('image_observation'):
        text = next((m.get("content", "") for m in reversed(history) if m["role"] == "user"), "")
        request._autonomous_image_fields = {**result['image_observation'], 'user_text': text,
                                            'image_count': getattr(request, '_autonomous_live_image_count', len(current_image_blocks))}
    relationship_decision = result.get('relationship_state_update') or (current_relationship if relationship_context else {})
    if request.username and speaker:
        selection = await asyncio.to_thread(control, config.DB_PATH, request.username, speaker)
        relationship_decision = effective_decision(relationship_decision, selection)
    request._normal_planner_result = agent_planner_result(
        default_agent_delivery_result(), result, relationship_context, relationship_decision
    )
    from .autonomous_delivery import configure_delivery
    configure_delivery(request, result)
    request._normal_agent_trace = {"engine": "harness-autonomous", "status": "success", "usage_scope": "summary", "tools": result["tool_trace"],
        "prompt_skills": result.get("prompt_skills", {}),
        "memory_completion_repairs": result.get("memory_completion_repairs", 0),
        "output_format_repairs": result.get("output_format_repairs", 0),
        "automatic_retries": result.get("automatic_retries", 0),
        "reply_dedup_repairs": result.get("reply_dedup_repairs", 0),
        "reply_dedup_report": result.get("reply_dedup_report", {}),
        "required_bubble_count": result.get("required_bubble_count"),
        "followup_decision": result.get("followup_decision"),
        "sticker_completion_repairs": result.get("sticker_completion_repairs", 0),
        "reply_envelope": json.loads(result["envelope"]),
        "reply_renderer": result.get("reply_renderer", {}),
        **({"fast_path": result["fast_path"]} if "fast_path" in result else {}),
        "llm_api_calls": result.get("llm_api_calls"), "usage": result.get("usage"),
        "tool_call_count": result.get("tool_call_count", 0),
        "points": request._autonomous_accounting.get('points', 0),
        "input_message_ids": result["input_message_ids"],
        "relationship_state": relationship_decision}
    from ..utils import save_chat_debug_log
    await save_chat_debug_log(request.username, speaker, "normal", selected_model,
                              snapshot(request._normal_agent_trace), "NORMAL_AGENT_AUTONOMOUS_TRACE", params=request._agent_log_params)
    return [{"role": "system", "content": profile}, *history[-31:]]


async def autonomous_delivery_content(request, effective_username):
    """Unpack the agent's validated envelope locally, with no legacy writer call."""
    from .autonomous_reply import render_envelope
    envelope = json.loads(request._autonomous_llm_response.text)
    content = render_envelope(envelope)
    usage = getattr(request, "_autonomous_usage", {}) or {}
    inp, out = int(usage.get("prompt_tokens", 0)), int(usage.get("completion_tokens", 0))
    await settle_autonomous_usage(request, effective_username)
    return content, inp, out


async def settle_autonomous_usage(request, effective_username):
    """Meter one foreground Agent attempt at most once, including failed attempts."""
    if getattr(request, '_autonomous_usage_accounted', False):
        return getattr(request, '_autonomous_accounting', {})
    request._autonomous_usage_accounted = True
    result = {'usage': getattr(request, '_autonomous_usage', {}) or {},
              'llm_api_calls': getattr(request, '_autonomous_llm_calls', 0),
              'tool_call_count': getattr(request, '_autonomous_tool_calls', 0),
              'billable': getattr(request, '_autonomous_billable', True) is not False}
    from ..agent_memory.usage import meter_user
    counters = await asyncio.shield(meter_user(effective_username, result, charge_membership=True))
    request._autonomous_accounting = counters
    return counters


def finalize_autonomous_memory(request, *, save_ok, generation_is_current):
    if save_ok and generation_is_current():
        emotional_state = getattr(request, "_autonomous_emotional_state", None)
        emotion_scope = getattr(request, "_autonomous_emotion_scope", None)
        if isinstance(emotional_state, dict) and emotion_scope and len(emotion_scope) >= 4:
            try:
                db_path, username, char_id, conv_id = emotion_scope[:4]
                client_context = emotion_scope[4] if len(emotion_scope) > 4 else None
                save_recent_emotional_carryover(
                    db_path,
                    username,
                    char_id,
                    conv_id,
                    emotional_state,
                    client_context=client_context,
                    now_ms=emotional_state.get("updated_at_ms"),
                )
            except Exception:
                pass
    store = getattr(request, "_autonomous_memory_store", None)
    scene_store = getattr(request, "_autonomous_scene_store", None) or store
    if (save_ok and generation_is_current() and scene_store is not None
            and getattr(request, "_autonomous_foreground_scene_sync", None)
            and not getattr(request, "_autonomous_scene_transition_committed", False)):
        fg_sync = request._autonomous_foreground_scene_sync
        try:
            from ..agent_memory.schema import connect as connect_memory_db
            from .autonomous_scene_state import commit_foreground_scene_transition
            reply_ids = list(getattr(request, "_autonomous_pending_reply_message_ids", ()) or ())
            with closing(connect_memory_db(scene_store.path)) as conn, conn:
                conn.execute("BEGIN IMMEDIATE")
                if commit_foreground_scene_transition(
                    conn, scene_store, fg_sync["physical_scene"],
                    source_message_ids=fg_sync.get("source_message_ids") or (),
                    reply_ids=reply_ids,
                    interaction_mode=fg_sync.get("interaction_mode", "virtual_roleplay"),
                ):
                    request._autonomous_scene_transition_committed = True
        except Exception:
            pass
    if store is None:
        return []
    try:
        if getattr(request, '_autonomous_before_reply_commit', None) is not None:
            return getattr(request, '_autonomous_committed_memories', []) if save_ok else []
        saved = store.commit(reply_succeeded=bool(save_ok), generation_is_current=generation_is_current)
        if save_ok and getattr(store, "review_requested", False) and generation_is_current():
            from ..agent_memory.jobs import enqueue
            from ..agent_memory.evidence import LOCAL
            from datetime import datetime
            enqueue(store.path, store.username, store.character_id, immediate=True,
                    target_period={"category": "daily", "period": datetime.now(LOCAL).date().isoformat()})
        return saved
    finally:
        if scene_store is not None and scene_store is not store:
            scene_store.discard()
        store.discard()
