"""Tests for cross-turn emotional carryover, relationship precedence, and profile cognitive metadata."""
import ast
import asyncio
import importlib
import json
import re
import sqlite3
from pathlib import Path
from types import SimpleNamespace

import pytest

from test_autonomous_normal import PACKAGE, model_result

ROOT = Path(__file__).resolve().parents[1]
normal = importlib.import_module(PACKAGE + '.autonomous_normal')
service = importlib.import_module(PACKAGE + '.autonomous_service')


def _semantic_plan_result(emotion='有点委屈，还没完全消气', inner_stance='想等对方先认真解释，暂时不想装作没事'):
    data = {
        'voice_reply': {'enabled': False, 'reason': 'text conversation'},
        'reply_language': {'language': 'Chinese', 'reason': 'current language'},
        'bubble_count': 1,
        'bubbles': [
            {
                'index': 1,
                'type': 'text',
                'purpose': 'answer_user',
                'parts': [
                    {
                        'kind': 'speech',
                        'required': ['character briefly replies while keeping a cool distance'],
                        'optional': {'preferred': [], 'allowed': []},
                    }
                ],
            }
        ],
        'semantic_packet': {
            'intent': 'acknowledge user without pretending the tension is gone',
            'state': {
                'emotion': emotion,
                'physical': 'sitting quietly',
                'relationship': 'committed_partner',
                'inner_stance': inner_stance,
            },
            'verbatim': [],
            'forbidden': {'literal': [], 'semantic': []},
            'emoji_policy': 'forbidden',
        },
        'used_facts': [],
    }
    return {
        'finish_reason': 'completed',
        'final_response': json.dumps(data, ensure_ascii=False),
        'usage': {'prompt_tokens': 10, 'completion_tokens': 20},
        'llm_api_calls': 1,
    }


def _find_static_chinese_prose_violations(path: Path, *, function_names: set[str] | None = None) -> list[str]:
    """Mirror test_prompt_source_registry.test_runtime_components_do_not_own_static_rule_prose."""
    tree = ast.parse(path.read_text(encoding='utf-8'))
    parents = {child: node for node in ast.walk(tree) for child in ast.iter_child_nodes(node)}
    if function_names is None:
        roots = [tree]
    else:
        roots = [
            node for node in tree.body
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name in function_names
        ]
    violations = []
    for root in roots:
        for node in ast.walk(root):
            if not isinstance(node, ast.Constant) or not isinstance(node.value, str):
                continue
            if len(node.value) < 12 or not re.search('[\u4e00-\u9fff]', node.value):
                continue
            if isinstance(parents.get(node), ast.Expr):
                continue
            chain, current = [], node
            while current in parents:
                current = parents[current]
                chain.append(current)
            if any(
                isinstance(parent, ast.Call)
                and isinstance(parent.func, ast.Attribute)
                and isinstance(parent.func.value, ast.Name)
                and parent.func.value.id == 're'
                for parent in chain
            ):
                continue
            violations.append(f'{path.relative_to(ROOT)}:{node.lineno}')
    return violations


def test_emotional_carryover_persists_across_period_boundary_and_expires_after_12h(tmp_path):
    db_path = tmp_path / 'emotion.sqlite'
    # 17:58 (afternoon) -> 18:03 (evening): crosses period boundary in 5 minutes.
    t_afternoon_ms = 1_764_410_280_000  # 2025-11-29 17:58:00+08:00
    t_evening_ms = t_afternoon_ms + 5 * 60 * 1000
    t_seven_hours_ms = t_afternoon_ms + 7 * 3600 * 1000
    t_expired_ms = t_afternoon_ms + 12 * 3600 * 1000 + 60 * 1000

    saved = service.save_recent_emotional_carryover(
        db_path,
        'alice',
        'twilight',
        'conv-1',
        {
            'emotion': '有些委屈和闷气',
            'inner_stance': '心里还介意刚才被敷衍，先保持一点距离',
            'unresolved': True,
        },
        client_context=SimpleNamespace(time_iso='2025-11-29T17:58:00+08:00'),
        now_ms=t_afternoon_ms,
    )
    assert saved is True

    # Cross-period read 5 minutes later must NOT reset recent emotion.
    carryover = service.load_recent_emotional_carryover(
        db_path, 'alice', 'twilight', 'conv-1', now_ms=t_evening_ms
    )
    assert carryover is not None
    assert carryover['emotion'] == '有些委屈和闷气'
    assert carryover['inner_stance'] == '心里还介意刚才被敷衍，先保持一点距离'
    assert carryover['minutes_ago'] == 5
    assert carryover['carryover_strength'] == 'fresh'
    assert carryover['unresolved'] is True
    assert carryover['updated_at_ms'] == t_afternoon_ms
    assert carryover['updated_at'].endswith('+00:00')

    # After 7 hours: still retained, marked fading.
    fading = service.load_recent_emotional_carryover(
        db_path, 'alice', 'twilight', 'conv-1', now_ms=t_seven_hours_ms
    )
    assert fading is not None
    assert fading['carryover_strength'] == 'fading'
    assert fading['minutes_ago'] == 420

    # After 12 hours + 1 minute: automatically expired.
    expired = service.load_recent_emotional_carryover(
        db_path, 'alice', 'twilight', 'conv-1', now_ms=t_expired_ms
    )
    assert expired is None

    # Stale older timestamp write must not overwrite a newer persisted turn.
    service.save_recent_emotional_carryover(
        db_path,
        'alice',
        'twilight',
        'conv-1',
        {'emotion': '更早的旧情绪', 'inner_stance': ''},
        now_ms=t_afternoon_ms - 60_000,
    )
    still_latest = service.load_recent_emotional_carryover(
        db_path, 'alice', 'twilight', 'conv-1', now_ms=t_evening_ms
    )
    assert still_latest['emotion'] == '有些委屈和闷气'


def test_emotional_carryover_degrades_safely_when_db_missing_or_corrupt(tmp_path):
    missing = tmp_path / 'does_not_exist.sqlite'
    assert service.load_recent_emotional_carryover(missing, 'alice', 'twilight', 'c1') is None
    assert not missing.exists()

    corrupt = tmp_path / 'corrupt.sqlite'
    corrupt.write_text('not a sqlite db', encoding='utf-8')
    assert service.load_recent_emotional_carryover(corrupt, 'alice', 'twilight', 'c1') is None

    empty_db = tmp_path / 'empty.sqlite'
    sqlite3.connect(empty_db).close()
    assert service.load_recent_emotional_carryover(empty_db, 'alice', 'twilight', 'c1') is None


def test_autonomous_turn_injects_carryover_to_cognition_only_and_captures_state(monkeypatch):
    observed_cognition = {}
    observed_renderer_context = {}

    async def fake_render(raw, render_context, **_kwargs):
        observed_renderer_context.update(render_context)
        rendered = model_result('嗯，我知道了。')['final_response']
        return rendered, {'status': 'rendered', 'model': normal.REPLY_RENDERER_MODEL}

    monkeypatch.setattr(normal, 'render_semantic_reply', fake_render)

    async def runner(prompt, _config, _tools, **_kwargs):
        observed_cognition.update(json.loads(prompt))
        return _semantic_plan_result()

    carryover = {
        'emotion': '上一轮还有点生闷气',
        'inner_stance': '不想马上翻篇',
        'minutes_ago': 3,
        'carryover_strength': 'fresh',
        'unresolved': True,
    }
    cognitive_meta = {
        'species': '独角兽',
        'mbti': 'INTJ',
        'profile_is_system_reference_only': True,
        'mbti_is_behavioral_tendency_only': True,
        'character_does_not_recite_profile_labels': True,
    }
    result = asyncio.run(normal.run_autonomous_turn(
        messages=[{'role': 'user', 'content': '别生气了嘛', 'message_id': 'u1'}],
        character_profile='暮光闪闪：独角兽',
        environment='晚上',
        model_config={normal.RENDERER_CONFIG_KEY: normal.REPLY_RENDERER_MODEL},
        recent_emotional_carryover=carryover,
        character_cognitive_meta=cognitive_meta,
        harness_runner=runner,
    ))

    assert observed_cognition['recent_emotional_carryover'] == carryover
    assert observed_cognition['character_cognitive_meta'] == cognitive_meta
    # Must never leak cognitive-only metadata directly into the expression renderer context.
    assert 'recent_emotional_carryover' not in observed_renderer_context
    assert 'character_cognitive_meta' not in observed_renderer_context
    assert result['emotional_state'] == {
        'emotion': '有点委屈，还没完全消气',
        'inner_stance': '想等对方先认真解释，暂时不想装作没事',
        'unresolved': True,
    }


def test_finalize_autonomous_memory_persists_emotion_only_on_successful_current_delivery(tmp_path):
    db_path = tmp_path / 'delivery.sqlite'
    now_ms = 1_764_410_280_000
    req = SimpleNamespace(
        _autonomous_memory_store=None,
        _autonomous_emotional_state={
            'emotion': '还是有点难过',
            'inner_stance': '想再冷静一会儿',
            'unresolved': True,
            'updated_at_ms': now_ms,
        },
        _autonomous_emotion_scope=(db_path, 'alice', 'twilight', 'conv-2', None),
    )

    service.finalize_autonomous_memory(req, save_ok=False, generation_is_current=lambda: True)
    assert service.load_recent_emotional_carryover(db_path, 'alice', 'twilight', 'conv-2', now_ms=now_ms + 1000) is None

    service.finalize_autonomous_memory(req, save_ok=True, generation_is_current=lambda: False)
    assert service.load_recent_emotional_carryover(db_path, 'alice', 'twilight', 'conv-2', now_ms=now_ms + 1000) is None

    service.finalize_autonomous_memory(req, save_ok=True, generation_is_current=lambda: True)
    loaded = service.load_recent_emotional_carryover(db_path, 'alice', 'twilight', 'conv-2', now_ms=now_ms + 60_000)
    assert loaded is not None
    assert loaded['emotion'] == '还是有点难过'
    assert loaded['inner_stance'] == '想再冷静一会儿'


@pytest.mark.parametrize('stage', ['committed_partner', 'intimate_partner', 'flirting'])
def test_established_partner_relationship_injects_authoritative_override_flags(stage):
    contract = normal._relationship_execution_contract({'relationship_stage': stage})
    assert contract['authoritative_current_relationship'] is True
    assert contract['overrides_profile_single_status'] is True

    raw_context = {'relationship_stage': stage, 'relationship_mode': 'manual'}
    annotated = service._annotate_relationship_context(raw_context)
    assert annotated['authoritative_current_relationship'] is True
    assert annotated['overrides_profile_single_status'] is True
    assert 'overrides_profile_single_status' not in raw_context  # Does not mutate input.

    observed = {}

    async def runner(prompt, _config, _tools, **_kwargs):
        observed.update(json.loads(prompt))
        return model_result('我就在这里。')

    asyncio.run(normal.run_autonomous_turn(
        messages=[{'role': 'user', 'content': '你以前谈过恋爱吗', 'message_id': 'u1'}],
        character_profile='暮光闪闪：单身设定旧描述',
        environment='',
        model_config={},
        relationship_context=annotated,
        harness_runner=runner,
    ))
    assert observed['relationship_state']['relationship_stage'] == stage
    assert set(observed['relationship_state']) == {
        'relationship_stage',
        'character_intimacy_style',
        'requested_escalation',
        'user_pressure_level',
    }
    assert observed['relationship_execution_contract']['authoritative_current_relationship'] is True
    assert observed['relationship_execution_contract']['overrides_profile_single_status'] is True


@pytest.mark.parametrize('stage', ['familiar', 'uncertain', 'new_contact'])
def test_non_romantic_stages_do_not_inject_partner_override_flags(stage):
    contract = normal._relationship_execution_contract({'relationship_stage': stage})
    assert 'overrides_profile_single_status' not in contract
    state = normal._prompt_relationship_state({
        'relationship_stage': stage,
        'character_intimacy_style': 'balanced',
        'requested_escalation': 'none',
        'user_pressure_level': 'low',
    })
    assert set(state) == {
        'relationship_stage',
        'character_intimacy_style',
        'requested_escalation',
        'user_pressure_level',
    }


def test_character_cognitive_meta_preserves_species_mbti_and_system_reference_markers():
    from Backend.chat_modules import character

    char = {
        'name': '暮光闪闪',
        'profileSpecies': '独角兽',
        'profileGender': '女',
        'profileAge': '成年',
        'profileMbti': 'intj',
        'profilePersonality': '严谨认真',
    }
    meta = character.build_character_cognitive_meta(char)
    assert meta['species'] == '独角兽'
    assert meta['mbti'] == 'INTJ'
    assert meta['mbti_tendency_reference']
    assert meta['profile_is_system_reference_only'] is True
    assert meta['mbti_is_behavioral_tendency_only'] is True
    assert meta['character_does_not_recite_profile_labels'] is True

    # Empty dict returns empty meta so minimal unit tests stay untouched.
    assert character.build_character_cognitive_meta({}) == {}
    # Existing include_guidance=False contract remains unchanged.
    block = character.build_character_profile_prompt_block(char, include_guidance=False)
    assert block.startswith('【角色档案】\n')
    assert '16人格：intj' in block


def test_post_reply_worker_preserves_unresolved_emotional_self_thread_below_6_points():
    from Backend.chat_modules import post_reply_state_worker as worker
    from Backend.chat_modules.autonomous_scene_state import FIELDS

    staged = []

    class FakeStore:
        def stage(self, **kwargs):
            staged.append(kwargs)

    business = SimpleNamespace(
        request=SimpleNamespace(username='alice', character_id='twilight', conversation_id='c1'),
        history=[{'role': 'user', 'message_id': 'u1', 'content': '算了不说了'}],
        text='算了不说了',
        settings=SimpleNamespace(enabled=False),
        shortcut=SimpleNamespace(description=False),
        lifecycle=None,
        schedules=[],
        followup_decision=None,
    )
    payload = {
        'messages': [{'role': 'user', 'message_id': 'u1', 'content': '算了不说了'}],
        'reply_ids': ['a1'],
        'evidence': {'u1': 'fp-u1', 'a1': 'fp-a1'},
        'required_memory_ids': [],
        'interaction_mode': 'instant_messaging',
        'bubble_count': 1,
    }
    replies = [{'message_id': 'a1', 'role': 'assistant', 'content': '嗯，那你先忙吧。', 'timestamp': 1}]
    snapshot = {'revision': 1, 'fields': {key: {'value': None, 'source_message_ids': ['u1']} for key in FIELDS}}
    data = {
        'scene_patch': {'reset': False, 'changes': {}},
        'memories': [
            {
                'content': '我心里还有点委屈，刚才被敷衍的事还没消气',
                'source_message_ids': ['u1', 'a1'],
                'category': 'self_thread',
                'importance': 4,
                'certainty': 'explicit',
                'occurred_at': None,
            },
            {
                'content': '我今天随手翻了两页普通笔记',
                'source_message_ids': ['a1'],
                'category': 'self_thread',
                'importance': 5,
                'certainty': 'explicit',
                'occurred_at': None,
            },
            {
                'content': '我已经释怀了，不再介意刚才的小事',
                'source_message_ids': ['a1'],
                'category': 'self_thread',
                'importance': 4,
                'certainty': 'explicit',
                'occurred_at': None,
            },
        ],
        'followup_decision': {'enabled': False, 'reason': '本轮已结束，不需要追发。'},
    }

    worker.validate_result(data, payload, replies, FakeStore(), business, snapshot)
    assert len(staged) == 1
    assert staged[0]['category'] == 'self_thread'
    assert staged[0]['importance'] == 4
    assert '还没消气' in staged[0]['content']


@pytest.mark.parametrize(('emotion', 'inner_stance', 'expected'), [
    ('calm, warm, quietly content', '', False),
    ('thoughtful, honest, slightly self-aware', 'character is relaxed and open', False),
    ('开心、轻松、愉快', '很享受一起聊天', False),
    ('flustered, warm, curious', 'character is eager and playful', False),
    ('已经释怀，和好了', '不再介意之前的小插曲', False),
    ('有点委屈，还没完全消气', '想等对方先认真解释，暂时不想装作没事', True),
    ('失落、难过', '还在意流星雨爽约的事', True),
    ('startled, hurt, jealous, no longer settled', 'cannot let it go yet', True),
    ('still stung and unsettled', 'unwilling to smooth it over', True),
    ('mildly deflated but calm and not hostile', 'character still feels let down and does not want to smooth it over on cue', True),
])
def test_extract_emotional_carryover_classifies_unresolved_accurately(emotion, inner_stance, expected):
    extracted = normal._extract_emotional_carryover_state({
        'emotion': emotion,
        'inner_stance': inner_stance,
    })
    assert extracted is not None
    assert extracted['unresolved'] is expected


def test_modified_runtime_files_have_zero_static_chinese_prose_violations():
    assert _find_static_chinese_prose_violations(ROOT / 'chat_modules/autonomous_service.py') == []
    assert _find_static_chinese_prose_violations(ROOT / 'chat_modules/character.py') == []
    assert _find_static_chinese_prose_violations(
        ROOT / 'chat_modules/autonomous_normal.py',
        function_names={
            '_prompt_relationship_state',
            '_extract_emotional_carryover_state',
            '_relationship_execution_contract',
            '_degraded_prompt_data',
        },
    ) == []
