"""Regression tests for recoverable DeepSeek semantic plan formatting."""

import asyncio
from copy import deepcopy
import json
import logging

import pytest

from Backend.chat_modules import semantic_reply_renderer as renderer
from Backend.chat_modules.semantic_reply_plan import normalize_semantic_plan


@pytest.fixture
def semantic_draft():
    return {
        'bubble_count': 1,
        'bubbles': [{
            'index': 1,
            'parts': [{
                'kind': 'speech',
                'required': ['问候用户'],
                'optional': {'preferred': [], 'allowed': []},
            }],
        }],
        'semantic_packet': {
            'intent': '平静地问好',
            'state': {'emotion': '放松', 'physical': '坐着', 'relationship': '熟悉'},
        },
    }


@pytest.mark.parametrize('count_edit', [{}, {'bubble_count': 4}, {'bubble_count': 0}])
def test_safe_draft_repairs_preserve_meaning(semantic_draft, count_edit, caplog):
    semantic_draft.pop('bubble_count')
    semantic_draft.update(count_edit)
    semantic_draft['physical_scene'] = {
        'location': '湖边',
        'surroundings': '',
        'contact': ' \t ',
        'visible': ['木船'],
    }
    semantic_draft['semantic_packet']['model_comment'] = '仅供内部检查'
    part = semantic_draft['bubbles'][0]['parts'][0]
    part.pop('optional')
    part['debug_note'] = '片段备注'
    original = deepcopy(semantic_draft)

    with caplog.at_level(logging.DEBUG, logger='Backend.chat_modules.semantic_reply_plan'):
        normalized = normalize_semantic_plan(semantic_draft)
    slots, packet = renderer._plan(normalized, include_physical_scene=True)

    assert normalized['bubble_count'] == 1
    assert packet['physical_scene'] == {
        'location': '湖边', 'surroundings': None, 'contact': None, 'visible': ['木船'],
    }
    assert 'physical_scene' not in normalized
    assert packet['verbatim'] == []
    assert packet['forbidden'] == {'literal': [], 'semantic': []}
    assert slots == [{
        'kind': 'speech', 'required': ['问候用户'], 'optional': {'preferred': [], 'allowed': []},
    }]
    assert 'model_comment' not in packet
    assert 'model_comment' in caplog.text and 'debug_note' in caplog.text
    assert '仅供内部检查' not in caplog.text and '片段备注' not in caplog.text
    assert semantic_draft == original


def test_nested_known_values_take_precedence(semantic_draft):
    packet = semantic_draft['semantic_packet']
    packet['physical_scene'] = {'location': '房间', 'line_of_sight': '窗外'}
    semantic_draft['physical_scene'] = {'location': '户外'}
    packet['forbidden'] = {'literal': ['不要说的原话']}
    packet['verbatim'] = ['必须照抄的原话']
    semantic_draft['bubbles'][0]['parts'][0]['optional'] = {'allowed': ['提到窗外']}

    slots, normalized_packet = renderer._plan(semantic_draft, include_physical_scene=True)

    assert normalized_packet['physical_scene'] == {'location': '房间', 'line_of_sight': '窗外'}
    assert normalized_packet['forbidden'] == {'literal': ['不要说的原话'], 'semantic': []}
    assert normalized_packet['verbatim'] == ['必须照抄的原话']
    assert slots[0]['optional'] == {'preferred': [], 'allowed': ['提到窗外']}


@pytest.mark.parametrize(('plan_changes', 'error'), [
    ({'bubbles': []}, '气泡数量无效'),
    ({'bubbles': [], 'bubble_count': 0}, '零文字气泡'),
    ({'bubbles': 'wrong'}, '气泡数量无效'),
    ({'bubble_count': True}, '气泡数量无效'),
    ({'bubble_count': '1'}, '气泡数量无效'),
    ({'bubbles': [{}] * 7}, '气泡数量无效'),
    ({'bubbles': [{'index': 2, 'parts': []}]}, '气泡序号无效'),
    ({'bubbles': [{'index': 1, 'parts': []}]}, '气泡片段数量无效'),
    ({'bubbles': [{'index': 1, 'parts': [{'kind': 'speech'}]}]}, 'kind 和 required'),
    ({'bubbles': [{'index': 1, 'parts': [{'kind': 'speech', 'required': [], 'optional': []}]}]}, 'optional'),
    ({'bubbles': [{'index': 1, 'parts': [{'kind': 'speech', 'required': '', 'optional': {}}]}]}, '字符串数组'),
    ({'semantic_packet': {}}, 'intent 和 state'),
    ({'semantic_packet': {'intent': ' ', 'state': {}}}, '意图或状态格式无效'),
    ({'physical_scene': {'contact': 7}}, '朝向或接触状态无效'),
    ({'physical_scene': {'visible': '木船'}}, '字符串数组'),
])
def test_invalid_drafts_still_fail(semantic_draft, plan_changes, error):
    with pytest.raises(ValueError, match=error):
        renderer._plan({**semantic_draft, **plan_changes}, include_physical_scene=True)


@pytest.mark.parametrize(('field', 'value', 'error'), [
    ('verbatim', '', '字符串数组'),
    ('forbidden', [], 'forbidden'),
    ('forbidden', {'literal': None}, '字符串数组'),
])
def test_explicit_invalid_packet_fields_are_not_defaulted(semantic_draft, field, value, error):
    semantic_draft['semantic_packet'][field] = value
    with pytest.raises(ValueError, match=error):
        renderer._plan(semantic_draft, include_physical_scene=True)


@pytest.mark.parametrize('delivery', [
    {'no_reply_reason': '暂时保持安静'},
    {'delivery_mode': 'assets_only'},
])
def test_zero_bubbles_remain_valid_for_explicit_no_text_delivery(delivery):
    assert renderer._plan(
        {'bubble_count': 0, 'bubbles': [], **delivery}, include_physical_scene=False,
    ) == ([], {})


def test_renderer_uses_repaired_draft_on_first_attempt(semantic_draft, monkeypatch):
    semantic_draft.pop('bubble_count')
    semantic_draft['bubbles'][0]['parts'][0].pop('optional')
    semantic_draft['physical_scene'] = {'location': '湖边', 'contact': ' '}
    semantic_draft['voice_reply'] = {'enabled': False, 'reason': '本轮使用文字'}
    semantic_draft['reply_language'] = {'language': 'Chinese', 'reason': '用户使用中文'}
    requests = []

    async def complete(request, _timeout):
        requests.append(request)
        return {'choices': [{'message': {'content': '晚上好，湖面这会儿很静。'}}]}

    async def write(*_args):
        pass

    monkeypatch.setattr(renderer, '_complete', complete)
    monkeypatch.setattr(renderer, 'write', write)
    output, trace = asyncio.run(renderer.render_semantic_reply(
        json.dumps(semantic_draft), {'interaction_mode': 'virtual_roleplay'}, timeout_seconds=8,
    ))

    assert len(requests) == 1
    assert '湖边' in requests[0]['messages'][-1]['content']
    result = json.loads(output)
    assert result['bubble_count'] == 1
    assert 'physical_scene' not in result
    assert trace['status'] == 'rendered'


def test_list_valued_physical_text_and_flattened_bubble_and_top_level_packet_fields_normalize(semantic_draft):
    # Exact production failure #1 (chatjob_1796239453148_febf0631): line_of_sight as list[str]
    semantic_draft['semantic_packet']['physical_scene'] = {
        'location': '床边',
        'line_of_sight': ["玉琪派's cheek and mane close up", 'the pillow and mattress beneath them'],
        'visible': ['玉琪派的脸', '床垫'],
    }
    # Exact production failure #2 (chatjob_1796239644043_695a9697): flattened single-part bubble
    semantic_draft['bubbles'].append({
        'index': 2,
        'type': 'text',
        'purpose': 'answer_user',
        'required': ['character promises to help set up the quiet corner'],
        'optional': {'preferred': [], 'allowed': []},
    })
    # Bonus production variation: optional semantic_packet fields spilled to top level
    semantic_draft['needs_anatomy'] = True
    semantic_draft['suggested_bubble_range'] = '1-2'
    semantic_draft['continuity_facts'] = ['玉琪派 is moving to 小马镇']
    semantic_draft['writing_preferences'] = ['keep whisper tone']

    normalized = normalize_semantic_plan(semantic_draft)
    slots, packet = renderer._plan(normalized, include_physical_scene=True)

    assert normalized['bubble_count'] == 2
    assert packet['physical_scene']['line_of_sight'] == (
        "玉琪派's cheek and mane close up; the pillow and mattress beneath them"
    )
    assert packet['needs_anatomy'] is True
    assert packet['suggested_bubble_range'] == '1-2'
    assert packet['continuity_facts'] == ['玉琪派 is moving to 小马镇']
    assert packet['writing_preferences'] == ['keep whisper tone']
    assert len(slots) == 2
    assert slots[1] == {
        'kind': 'speech',
        'required': ['character promises to help set up the quiet corner'],
        'optional': {'preferred': [], 'allowed': []},
    }
