"""Record scene, memory and follow-up after delivery; never regenerate a reply."""
from __future__ import annotations

import asyncio
from contextlib import closing
import json
import re
import time
from types import SimpleNamespace

from .memory_content import (MEMORY_EXPRESSION_RULE, contains_expression_directive, is_character_memory,
                             only_expression_directive)
from .post_reply_state import connect, mark


_EMOTIONAL_STATE_OUTPUT_INSTRUCTION = (
    'scene_patch、memories、followup_decision 仍是必填字段；本轮缺少前台情绪时可另加 emotional_state。'
    '仅根据本轮消息和已交付回复记录角色自己的情绪余温，不推测用户的心理。'
    '有证据时返回 {"emotion":"情绪短语","inner_stance":"内在倾向","unresolved":true}，'
    '未知的短语填空串；明确化解时 unresolved=false。普通寒暄或缺乏延续依据时省略该字段。'
)
_RESOLVED_EMOTION_RE = re.compile(
    r'已释怀|已经释怀|彻底释怀|已经和好|完全消气|不再介意|不介意了|彻底原谅|\bresolved\b|\bforgiven\b',
    re.IGNORECASE,
)
_UNRESOLVED_EMOTION_RE = re.compile(
    r'未化解|未释怀|没释怀|还没消气|还在生气|还在介意|有点介意|心结|疙瘩|委屈|难过|失落|受伤|'
    r'不开心|闷闷不乐|还没缓过来|余怒|赌气|冷淡|疏远|生闷气|耿耿于怀|压抑|憋屈|'
    r'\bunresolved\b|\blingering\b|\bresent|\bhurt\b|\bupset\b',
    re.IGNORECASE,
)
_USER_DEPARTURE_RE = re.compile(
    r'离开|走了|出去|出门|回房间|退场|起身走|先走|不在场|不在这|不在房间|换个地方|切场景|重置|退出扮演|'
    r'\b(?:left|walked out|stepped out|leaving|reset)\b',
    re.IGNORECASE,
)
_USER_POSTURE_CUE_RE = re.compile(
    r'位置|姿势|坐|站|躺|趴|靠|跪|蹲|移|挪|走|过来|过去|起身|凑近|转身|换到',
)
_USER_MENTION_ONLY_RE = re.compile(r'^(?:\s*@[^\s@，,。！？!?:：]+)+\s*$')
_PROFILE_NAME_LINE_RE = re.compile(r'(?m)^(?:名称|姓名|角色名)\s*[:：]\s*([^\n（(]{1,24})')


def _known_character_names(payload) -> set[str]:
    names: set[str] = set()
    flags = payload.get('request_flags') or {}
    if isinstance(flags, dict):
        speaker_name = str(flags.get('_normal_speaker_character_name') or '').strip()
        if len(speaker_name) >= 2:
            names.add(speaker_name)
    for row in payload.get('messages') or ():
        if isinstance(row, dict) and row.get('role') == 'assistant':
            sname = str(row.get('speaker_name') or '').strip()
            if len(sname) >= 2:
                names.add(sname)
    profile = str(payload.get('profile') or '')
    for match in _PROFILE_NAME_LINE_RE.finditer(profile):
        pname = match.group(1).strip()
        if len(pname) >= 2:
            names.add(pname)
    names.discard('用户')
    names.discard('user')
    return names


def _protect_user_position_slot(patch, snapshot, payload, current_user_rows) -> None:
    """Prevent accidental nulling or character-posture overwriting of user_position in group/ongoing turns."""
    if not isinstance(patch, dict) or patch.get('reset'):
        return
    changes = patch.get('changes')
    if not isinstance(changes, dict) or 'user_position' not in changes:
        return
    old_fields = (snapshot or {}).get('fields') or {}
    old_user_pos = old_fields.get('user_position', {}).get('value') if isinstance(old_fields.get('user_position'), dict) else None
    if not isinstance(old_user_pos, str) or not old_user_pos.strip():
        return
    new_user_pos = changes['user_position'].get('value')
    user_text = '\n'.join(
        str(row.get('content') or '') for row in (current_user_rows or ())
        if isinstance(row, dict) and not row.get('system_instruction')
    ).strip()
    if new_user_pos is None:
        if _USER_DEPARTURE_RE.search(user_text):
            return
        flags = payload.get('request_flags') or {}
        assistant_speakers = {
            str(row.get('speaker_character_id') or row.get('speaker_name') or '').strip()
            for row in (payload.get('messages') or ())
            if isinstance(row, dict) and row.get('role') == 'assistant'
            and (row.get('speaker_character_id') or row.get('speaker_name'))
        }
        is_group_turn = (
            bool(flags.get('_normal_speaker_is_guest'))
            or (
                bool(payload.get('scene_character_id'))
                and bool(flags.get('_normal_speaker_character_id'))
                and payload.get('scene_character_id') != flags.get('_normal_speaker_character_id')
            )
            or len(assistant_speakers) >= 2
        )
        is_mention_or_shortcut = (
            not user_text
            or bool(_USER_MENTION_ONLY_RE.match(user_text))
            or all(bool(row.get('system_instruction')) for row in (current_user_rows or ()) if isinstance(row, dict))
        )
        if is_group_turn or is_mention_or_shortcut or not _USER_POSTURE_CUE_RE.search(user_text):
            del changes['user_position']
        return
    if isinstance(new_user_pos, str):
        stripped = new_user_pos.lstrip()
        first_clause = re.split(r'[，,。；;]', stripped, maxsplit=1)[0]
        if '用户' in first_clause or re.search(r'\buser\b', first_clause, re.IGNORECASE):
            return
        char_names = _known_character_names(payload) | {'角色'}
        for name in char_names:
            if stripped.startswith(name) and not old_user_pos.lstrip().startswith(name):
                del changes['user_position']
                return


def _is_unresolved_emotion_self_thread(category, content) -> bool:
    """Keep mid/short-term unresolved emotional threads from being dropped by the 6-point cutoff."""
    if category != 'self_thread' or not isinstance(content, str):
        return False
    if _RESOLVED_EMOTION_RE.search(content):
        return False
    return bool(_UNRESOLVED_EMOTION_RE.search(content))


def _background_emotional_state(data, created_ms):
    """Use the delivered turn's clock, including when a job runs after restart."""
    if not isinstance(data, dict) or data.keys() != {'emotion', 'inner_stance', 'unresolved'}:
        return None
    emotion, inner_stance = data['emotion'], data['inner_stance']
    if (not isinstance(emotion, str) or not isinstance(inner_stance, str)
            or type(data['unresolved']) is not bool or not (emotion.strip() or inner_stance.strip())):
        return None
    from .autonomous_normal import is_unresolved_emotional_state
    unresolved = data['unresolved'] and is_unresolved_emotional_state(emotion, inner_stance)
    return {**data, 'unresolved': unresolved, 'updated_at_ms': created_ms}


def _persist_emotional_state_on_connection(conn, job, payload) -> None:
    """Idempotently persist turn emotional carryover without overwriting newer turns."""
    emotional_state = payload.get('emotional_state') if isinstance(payload, dict) else None
    if not isinstance(emotional_state, dict):
        return
    emotion = str(emotional_state.get('emotion') or '').strip()[:300]
    inner_stance = str(emotional_state.get('inner_stance') or '').strip()[:180]
    if not emotion and not inner_stance:
        return
    raw_updated = emotional_state.get('updated_at_ms')
    try:
        updated_ms = int(raw_updated) if raw_updated else int(time.time() * 1000)
    except (TypeError, ValueError):
        updated_ms = int(time.time() * 1000)
    reactive_payload = {
        'label': emotion or 'lingering',
        'recent_emotion': emotion,
        'inner_stance': inner_stance,
        'updated_at_ms': updated_ms,
        'unresolved': bool(emotional_state.get('unresolved', True)),
        'source': 'post_reply_state_worker',
    }
    blend = emotion[:900] if emotion else inner_stance[:900]
    period = time.strftime('%Y-%m-%d', time.localtime(updated_ms / 1000))
    try:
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
               WHERE excluded.updated_ms > normal_emotion_state.updated_ms""",
            (
                job['username'],
                job['character_id'],
                job['conversation_id'],
                period,
                '{}',
                json.dumps(reactive_payload, ensure_ascii=False),
                blend,
                updated_ms,
            ),
        )
    except Exception:
        # Minimal test databases may omit normal_emotion_state; never block memory/scene commit.
        return


def parse_state_response(text):
    """Accept a single JSON code fence without weakening state validation."""
    raw = text.strip()
    fenced = re.fullmatch(r'```(?:json)?\s*\n?(.*?)\n?```', raw, re.DOTALL | re.IGNORECASE)
    if fenced:
        raw = fenced.group(1).strip()
    try:
        return json.loads(raw)
    except json.JSONDecodeError as exc:
        raise ValueError('后台必须返回完整JSON对象，禁止说明文字或代码块。输出开头：' + raw[:160]) from exc


def valid_evidence(conn, job, payload):
    from ..agent_memory.evidence import matches
    state = conn.execute('SELECT epoch,enabled FROM agent_memory_state WHERE username=? AND character_id=?',
                         (job['username'], job['character_id'])).fetchone()
    if not state or not state['enabled'] or state['epoch'] != payload['epoch']:
        return False
    settings = conn.execute('SELECT settings FROM user_settings s JOIN users u ON u.id=s.user_id '
                            'WHERE u.username=?', (job['username'],)).fetchone()
    if settings and json.loads(settings[0]).get('memory_enabled') is False:
        return False
    return all(matches(conn, job['username'], job['character_id'], mid, fingerprint)
               for mid, fingerprint in payload['evidence'].items())


def load_material(path, job, payload):
    with closing(connect(path)) as conn:
        if not valid_evidence(conn, job, payload):
            return None
        replies = []
        for mid in payload['reply_ids']:
            row = conn.execute('SELECT message_id,role,content,timestamp FROM messages '
                'WHERE conversation_id=? AND message_id=? AND deleted_at IS NULL AND COALESCE(is_hidden,0)=0',
                (job['conversation_id'], mid)).fetchone()
            if not row:
                return None
            replies.append(dict(row))
        return replies


async def business_for(job, payload):
    from ..proactive_settings import load_proactive_settings
    from .autonomous_contracts import user_batch
    request = SimpleNamespace(username=job['username'], character_id=payload['main_character_id'],
        conversation_id=job['conversation_id'], reply_character_id=job['character_id'],
        **payload.get('request_flags', {}))
    return SimpleNamespace(request=request, history=payload['messages'],
        text='\n'.join(m.get('content', '') for m in user_batch(payload['messages'])),
        settings=await load_proactive_settings(job['username']),
        shortcut=SimpleNamespace(description=payload.get('description', False)),
        lifecycle=payload.get('dead'), schedules=[], followup_decision=None)


def validate_result(data, payload, replies, store, business, snapshot, *,
                    preserve_incomplete_positions=False):
    from ..agent_memory.store import FRAGMENT_CATEGORIES
    from .autonomous_contracts import user_batch
    from .autonomous_scene_state import validate_patch
    from .autonomous_followup import finalize_followup
    if (not isinstance(data, dict)
            or set(data) - {'emotional_state'} != {'scene_patch', 'memories', 'followup_decision'}):
        raise ValueError('后台必须返回scene_patch、memories、followup_decision，并可补充emotional_state')
    allowed_scene_sources = set(payload['evidence']) | {
        ref for field in (snapshot or {}).get('fields', {}).values()
        if isinstance(field, dict)
        for ref in field.get('source_message_ids', ())
    }
    patch = validate_patch(data['scene_patch'], allowed_scene_sources,
                           initial=not snapshot['fields'], previous=snapshot['fields'],
                           preserve_incomplete_positions=preserve_incomplete_positions)
    current_user_rows = user_batch(payload['messages'])
    _protect_user_position_slot(patch, snapshot, payload, current_user_rows)
    mode = payload.get('interaction_mode')
    if mode in ('instant_messaging', 'virtual_roleplay'):
        refs = payload['reply_ids'] or [m['message_id'] for m in payload['messages'] if m.get('message_id')][-1:]
        patch['changes']['interaction_mode'] = {'value': mode, 'source_message_ids': refs}
    memories = data['memories']
    if not isinstance(memories, list) or len(memories) > 8:
        raise ValueError('memories必须是最多8项的数组，无需记忆时为空数组')
    required = set(payload.get('required_memory_ids', []))
    current_user_ids = {m.get('message_id') for m in current_user_rows
                        if not only_expression_directive(str(m.get('content') or ''))}
    if current_user_rows and not current_user_ids:
        # A delivered rewrite by itself is not a new life event or relationship change.
        memories = []
    reply_ids = set(payload['reply_ids'])
    covered = set()
    for item in memories:
        if not isinstance(item, dict) or set(item) - {'content','source_message_ids','category','importance','certainty','occurred_at'}:
            raise ValueError('记忆项字段不符合合同')
        category = item.get('category')
        if category not in FRAGMENT_CATEGORIES:
            raise ValueError('记忆category非法')
        refs = item.get('source_message_ids')
        if not isinstance(refs, list) or not refs or not set(refs) <= payload['evidence'].keys():
            raise ValueError('记忆必须引用本轮可核对的消息ID')
        refs_set = set(refs)
        content = item.get('content')
        importance = item.get('importance')
        if not isinstance(content, str) or type(importance) is not int or not 1 <= importance <= 10:
            raise ValueError('记忆需要正文与1至10的整数重要性')
        if not is_character_memory(content) or contains_expression_directive(content):
            continue
        # An explicitly taught term may matter even if it is not a major episode.
        learned_term = (category == 'episode' and refs_set & current_user_ids and refs_set & reply_ids
                        and re.search(r'学到|学会|听懂|懂了|明白|\blearned\b|\bunderstood\b', content, re.IGNORECASE))
        if not refs_set & required and not learned_term:
            if _is_unresolved_emotion_self_thread(category, content):
                minimum = 4
            else:
                minimum = 7 if category in {'episode', 'activity'} else 6
            if importance < minimum or not refs_set & (current_user_ids | reply_ids):
                continue
        # Understanding is an inference by definition. Conservatively lower its
        # certainty here instead of spending another model call repairing a label.
        certainty = item.get('certainty', 'explicit')
        if category == 'understanding':
            certainty = 'inferred'
        store.stage(kind='fact', content=content, source_message_ids=refs,
            occurred_at=item.get('occurred_at'), category=category, certainty=certainty, importance=importance)
        covered.update(refs)
    if required - covered:
        raise ValueError('请用当前角色第一人称记录用户明确要求记住的生活内容，引用对应的required_memory_ids。')
    text_replies = [row for row in replies if row.get('content')]
    text_replies = text_replies[:payload.get('bubble_count', len(text_replies))]
    delivered = {'bubbles': [{'index': i+1, 'type': 'text', 'purpose': 'answer_user',
        'parts': [{'kind': 'speech', 'text': row['content']}]} for i, row in enumerate(text_replies)]}
    finalize_followup(business, {**delivered, 'bubble_count': len(text_replies),
                                  'followup_decision': data['followup_decision']})
    return patch


def commit_result(path, job, payload, store, business, snapshot, patch, scene_store=None):
    from .autonomous_scene_state import commit_scene
    from .autonomous_schedule import persist_schedules
    active_scene_store = scene_store or store
    with closing(connect(path)) as conn, conn:
        conn.execute('BEGIN IMMEDIATE')
        current = conn.execute('SELECT status FROM normal_post_reply_jobs WHERE id=?', (job['id'],)).fetchone()
        if not current or current['status'] in ('done', 'cancelled', 'exhausted'):
            return
        if not valid_evidence(conn, job, payload):
            conn.execute("UPDATE normal_post_reply_jobs SET status='cancelled',payload='{}',updated_ms=? WHERE id=?",
                         (int(time.time()*1000), job['id']))
            return
        store.commit_on_connection(conn, generation_is_current=lambda: True)
        commit_scene(conn, active_scene_store, snapshot, patch, payload['reply_ids'])
        _persist_emotional_state_on_connection(conn, job, payload)
        # A new user message supersedes optional follow-up for the older reply.
        anchor = conn.execute('SELECT MAX(sequence_number) FROM messages WHERE conversation_id=? '
            'AND message_id IN (' + ','.join('?' for _ in payload['reply_ids']) + ')',
            (job['conversation_id'], *payload['reply_ids'])).fetchone()[0] if payload['reply_ids'] else None
        newer = anchor is None or conn.execute('SELECT 1 FROM messages WHERE conversation_id=? '
            "AND role='user' AND sequence_number>? AND deleted_at IS NULL AND COALESCE(is_hidden,0)=0 LIMIT 1",
            (job['conversation_id'], anchor)).fetchone()
        settings = conn.execute('SELECT settings FROM user_settings s JOIN users u ON u.id=s.user_id '
                                'WHERE u.username=?', (job['username'],)).fetchone()
        proactive = not settings or json.loads(settings[0]).get('proactive_messages_enabled') is not False
        dead = conn.execute("SELECT 1 FROM normal_character_lifecycle WHERE username=? AND character_id=? "
                            "AND conversation_id=? AND state='dead'",
                            (job['username'], job['character_id'], job['conversation_id'])).fetchone()
        if newer or not proactive or dead:
            business.schedules.clear()
        persist_schedules(conn, business)
        conn.execute("UPDATE normal_post_reply_jobs SET status='done',payload='{}',last_error=NULL,updated_ms=? WHERE id=?",
                     (int(time.time()*1000), job['id']))


async def process(path, job, *, harness_runner=None, model_config=None,
                  preserve_incomplete_positions=False):
    from .agent_logging import log_scope
    from types import SimpleNamespace
    payload = json.loads(job['payload'])
    async with log_scope(job['username'], job['character_id'], 'normal',
            request=SimpleNamespace(character_id=payload['main_character_id']),
            params={'trace_id': 'post_reply:' + job['id'], 'phase': 'background_memory',
                    'conversation_id': job['conversation_id'], 'post_reply_job_id': job['id']},
            model_config=model_config):
        return await _process(path, job, harness_runner=harness_runner, model_config=model_config,
                              preserve_incomplete_positions=preserve_incomplete_positions)


async def _process(path, job, *, harness_runner=None, model_config=None,
                   preserve_incomplete_positions=False):
    from ..agent_memory.store import AgentMemoryStore, FRAGMENT_CATEGORIES
    from ..agent_memory.usage import record, meter_user
    from .autonomous_scene_state import load_scene
    from .harness_runtime import run_harness_turn
    from .Prompts import POST_REPLY_STATE_PROMPT, continuity, followup_contract
    payload = json.loads(job['payload'])
    expression_only_ids = {m.get('message_id') for m in payload['messages'] if m.get('role') == 'user'
                           and only_expression_directive(str(m.get('content') or ''))}
    payload['required_memory_ids'] = [mid for mid in payload.get('required_memory_ids', []) if mid not in expression_only_ids]
    replies = await asyncio.to_thread(load_material, path, job, payload)
    if replies is None:
        await asyncio.to_thread(mark, path, job['id'], 'cancelled')
        return
    store = AgentMemoryStore(path, username=job['username'], character_id=job['character_id'],
                            conversation_id=job['conversation_id'], allowed_sources=payload['evidence'])
    scene_character_id = payload.get('scene_character_id') or payload.get('main_character_id') or job['character_id']
    scene_store = (
        AgentMemoryStore(path, username=job['username'], character_id=scene_character_id,
                         conversation_id=job['conversation_id'], allowed_sources=payload['evidence'])
        if scene_character_id != job['character_id']
        else store
    )
    try:
        snapshot = await asyncio.to_thread(load_scene, scene_store)
        business = await business_for(job, payload)
        from .autonomous_followup import eligibility
        if model_config is None:
            from .. import config
            model_config = config.model_manager.get_model_for_task('normal')
        recent = await asyncio.to_thread(store.list, kind='fact', limit=24)
        prompt = {'phase': 'post_reply_state', 'character_profile': payload['profile'],
            'current_scene': snapshot, 'messages': payload['messages'], 'delivered_reply': replies,
            'recent_memories': [{'category': r['category'], 'content': r['content']} for r in recent
                                if r['category'] in FRAGMENT_CATEGORIES and not contains_expression_directive(r['content'])],
            'required_memory_ids': payload['required_memory_ids'],
            'interaction_mode': payload.get('interaction_mode'),
            'allowed_source_ids': list(payload['evidence']), 'continuity_rules': continuity,
            'validation_feedback': job.get('last_error'),
            'position_dependencies': [
                {'changed_field': moving, 'recheck_field': other,
                 'include_recheck_field_when_changed': True,
                 'must_not_invent_movement': True,
                 'preserve_value': snapshot['fields'][other]['value']}
                for moving, other, subject in [('character_position', 'user_position', '角色'),
                                               ('user_position', 'character_position', '用户')]
                if subject in str(snapshot['fields'].get(other, {}).get('value') or '')],
            'followup_contract': followup_contract, 'followup_blocked_reason': eligibility(business)}
        turn_emotional_state = payload.get('emotional_state')
        has_foreground_emotion = isinstance(turn_emotional_state, dict) and (
            turn_emotional_state.get('emotion') or turn_emotional_state.get('inner_stance'))
        system_prompt = POST_REPLY_STATE_PROMPT + '\n' + MEMORY_EXPRESSION_RULE
        if has_foreground_emotion:
            prompt['turn_emotional_state'] = turn_emotional_state
        else:
            system_prompt += '\n' + _EMOTIONAL_STATE_OUTPUT_INSTRUCTION
        if model_config.get('harness_provider') == 'local-openai':
            from .local_state_contract import add_local_state_contract
            add_local_state_contract(prompt, payload['messages'], replies, snapshot,
                                     allow_emotional_state=not has_foreground_emotion)
        usage = {}
        try:
            result = await (harness_runner or run_harness_turn)(json.dumps(prompt, ensure_ascii=False),
                model_config, {}, system_prompt=system_prompt, reasoning_effort='low',
                timeout_seconds=60, max_tokens=8192)
            usage = {**result, 'incomplete': False}
            if result.get('finish_reason') != 'completed':
                raise ValueError('后台状态生成未完成：' + str(result.get('finish_reason'))
                                 + '；只输出必要变化和简洁JSON，不重复历史或展开解释。')
            data = parse_state_response(result['final_response'])
            patch = validate_result(data, payload, replies, store, business, snapshot,
                                    preserve_incomplete_positions=preserve_incomplete_positions)
            if not has_foreground_emotion:
                payload['emotional_state'] = _background_emotional_state(data.get('emotional_state'), job['created_ms'])
            if business.schedules:
                import aiosqlite
                from ..scheduled_followup import proactive_reply_limit_reached
                async with aiosqlite.connect(path) as conn:
                    if (await proactive_reply_limit_reached(conn, job['conversation_id'])).get('reached'):
                        business.schedules.clear()
            await asyncio.to_thread(commit_result, path, job, payload, store, business, snapshot, patch, scene_store)
        except BaseException as exc:
            usage = usage or getattr(exc, 'harness_usage', {})
            if usage:
                usage['incomplete'] = True
            raise
        finally:
            if usage:
                await asyncio.shield(meter_user(job['username'], usage, charge_membership=True))
                await asyncio.shield(asyncio.to_thread(record, path, job['username'], job['character_id'],
                                                       'post_reply', usage))
    finally:
        if scene_store is not store:
            scene_store.discard()
        store.discard()
