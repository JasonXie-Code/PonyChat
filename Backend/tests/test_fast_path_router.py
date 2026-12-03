"""Regression tests confirming the 12B fast path is removed for ALL turns (solo + group)."""
from __future__ import annotations

import importlib
import json
from types import SimpleNamespace

import pytest

from Backend.chat_modules import autonomous_normal as normal
from Backend.chat_modules import semantic_reply_renderer as renderer


def _semantic_plan_envelope(text: str = '早上好呀！') -> tuple[str, str]:
    plan = {
        'voice_reply': {'enabled': False, 'reason': 'text'},
        'reply_language': {'language': 'Chinese', 'reason': 'zh'},
        'bubble_count': 1,
        'bubbles': [{
            'index': 1,
            'type': 'text',
            'purpose': 'answer_user',
            'parts': [{
                'kind': 'speech',
                'required': ['character greets user warmly'],
                'optional': {'preferred': [], 'allowed': []},
            }],
        }],
        'semantic_packet': {
            'intent': 'warm greeting',
            'state': {'emotion': 'cheerful', 'physical': 'at desk', 'relationship': 'friends'},
            'verbatim': [],
            'forbidden': {'literal': [], 'semantic': []},
            'emoji_policy': 'forbidden',
        },
        'used_facts': [],
    }
    rendered = {
        'voice_reply': {'enabled': False, 'reason': 'text'},
        'reply_language': {'language': 'Chinese', 'reason': 'zh'},
        'bubble_count': 1,
        'bubbles': [{
            'index': 1,
            'type': 'text',
            'purpose': 'answer_user',
            'parts': [{'kind': 'speech', 'text': text}],
        }],
    }
    return json.dumps(plan, ensure_ascii=False), json.dumps(rendered, ensure_ascii=False)


def test_fast_path_router_module_is_removed():
    with pytest.raises(ModuleNotFoundError):
        importlib.import_module('Backend.chat_modules.fast_path_router')


@pytest.mark.asyncio
async def test_solo_normal_turn_always_routes_through_deepseek_planner_and_gemma_renderer(monkeypatch):
    plan_raw, rendered_raw = _semantic_plan_envelope('早安呀，今天精神不错！')
    planner_calls: list[dict] = []
    render_calls: list[dict] = []

    async def fake_harness(prompt, cfg, tools, **kwargs):
        planner_calls.append({'cfg': cfg, 'prompt': prompt})
        return {
            'finish_reason': 'completed',
            'final_response': plan_raw,
            'llm_api_calls': 1,
            'tool_call_count': 0,
            'usage': {'prompt_tokens': 1200, 'completion_tokens': 120},
        }

    async def fake_render(raw, context, **kwargs):
        render_calls.append({'raw': raw, 'context': context})
        return rendered_raw, {'status': 'rendered', 'model': renderer.MODEL, 'attempts': 1}

    monkeypatch.setattr(normal, 'render_semantic_reply', fake_render)
    cfg = {'model_name': 'deepseek-chat', renderer.RENDERER_CONFIG_KEY: renderer.MODEL}
    turn = await normal.run_autonomous_turn(
        messages=[{'role': 'user', 'content': '早上好呀！', 'message_id': 'u_solo_1'}],
        character_profile='名称：碧琪\n性格活泼热情。',
        environment='',
        model_config=cfg,
        defer_state=True,
        allow_fast_path=True,
        harness_runner=fake_harness,
    )
    assert len(planner_calls) == 1
    assert len(render_calls) == 1
    assert 'fast_path' not in turn
    assert turn['reply_renderer']['status'] == 'rendered'
    assert turn['reply_renderer'].get('fast_path') is not True


@pytest.mark.asyncio
async def test_temp_group_turn_always_routes_through_deepseek_planner_and_gemma_renderer(monkeypatch):
    plan_raw, rendered_raw = _semantic_plan_envelope('好呀，我们轻手轻脚去楼下拿毯子吧！')
    planner_calls: list[dict] = []
    render_calls: list[dict] = []

    async def fake_harness(prompt, cfg, tools, **kwargs):
        planner_calls.append({'cfg': cfg, 'prompt': prompt})
        return {
            'finish_reason': 'completed',
            'final_response': plan_raw,
            'llm_api_calls': 1,
            'tool_call_count': 0,
            'usage': {'prompt_tokens': 1500, 'completion_tokens': 140},
        }

    async def fake_render(raw, context, **kwargs):
        render_calls.append({'raw': raw, 'context': context})
        return rendered_raw, {'status': 'rendered', 'model': renderer.MODEL, 'attempts': 1}

    monkeypatch.setattr(normal, 'render_semantic_reply', fake_render)
    req = SimpleNamespace(
        character_id='pinkie',
        _temp_group_active_for_turn=True,
        _normal_temp_group_auto_continue=True,
        _temp_group_participants=[
            {'character_id': 'pinkie', 'name': '碧琪', 'is_primary': True},
            {'character_id': 'marble', 'name': '玉琪派', 'is_primary': False},
        ],
        _temp_group_last_speaker_id='marble',
        _normal_main_character_name='碧琪',
        _normal_speaker_name='碧琪',
        _normal_speaker_character_id='pinkie',
    )
    business = SimpleNamespace(
        request=req,
        settings=SimpleNamespace(enabled=False),
        shortcut=SimpleNamespace(description=None, story=None),
        register=lambda capability: None,
        finalize_delivery=lambda data: None,
        death_expected=False,
        reminder_expected=False,
    )
    cfg = {'model_name': 'deepseek-chat', renderer.RENDERER_CONFIG_KEY: renderer.MODEL}
    turn = await normal.run_autonomous_turn(
        messages=[
            {'role': 'user', 'content': '@玉琪派 你们去糖块屋拿毯子吧', 'message_id': 'u_grp_1'},
            {'role': 'assistant', 'content': '嗯哼……好呀，我想要紫色的。', 'message_id': 'a_grp_1',
             'speaker_character_id': 'marble', 'speaker_name': '玉琪派'},
        ],
        character_profile='名称：碧琪\n性格活泼热情。',
        environment='【当前临时群聊】在场角色：碧琪、玉琪派',
        model_config=cfg,
        speaker_character_id='pinkie',
        business_tools=business,
        defer_state=True,
        allow_fast_path=True,
        harness_runner=fake_harness,
    )
    assert len(planner_calls) == 1
    assert len(render_calls) == 1
    assert 'fast_path' not in turn
    assert turn['reply_renderer']['status'] == 'rendered'
    assert turn['reply_renderer'].get('fast_path') is not True
