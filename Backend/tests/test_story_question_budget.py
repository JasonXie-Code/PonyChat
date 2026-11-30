"""Story replies limit spoken questions with one local corrective rewrite."""

import asyncio
import json

import pytest

from Backend.chat_modules import semantic_reply_renderer as renderer
from Backend.chat_modules.autonomous_reply import render_envelope_parts, reply_envelope
from Backend.chat_modules.story_questions import story_question_violations
from Backend.chat_modules.WriterPrompts import ROLEPLAY_WRITING, STORY_PROGRESSION_WRITING


@pytest.mark.parametrize(('bubbles', 'verbatim', 'total', 'longest_run', 'violation'), [
    (['月亮升起来了。', '（我张开地图。）'], (), 0, 0, False),
    (['该出发了吗？？！', '我把灯提起来。'], (), 1, 1, False),
    (['一起去吗?!!', '我打开木门。', '你听见了吗？'], (), 2, 1, False),
    (['去吗？', '我打开木门。', '你看见了什么?', '我指给你看。', '在那里吗？'], (), 3, 1, True),
    (['一起去吗？', '你听见了吗?'], (), 2, 2, True),
    (['一起去吗？你听见了吗?'], (), 2, 1, False),
    (['（我心想（该出发了吗？））我拿起手电。', '（守卫问：什么时候？）我递给他钥匙。'], (), 0, 0, False),
    (['我认出纸条上写着「你还在吗？」，先把门关上。', '(我心想真的是他?)应该是吧？'],
     ('你还在吗？',), 1, 1, False),
    (['纸上还有「要进去吗？」和「要进去吗？」。'], ('要进去吗？',), 0, 0, False),
    (['没有闭合的括号（现在过去吗？'], (), 1, 1, False),
])
def test_story_question_violations(bubbles, verbatim, total, longest_run, violation):
    assert story_question_violations(bubbles, verbatim=verbatim) == {
        'total_questions': total,
        'consecutive_question_bubbles': longest_run,
        'violation': violation,
    }


FIRST_DRAFT = '要把木门打开吗？\n\n你想进里面看看吗？'
FIXED_DRAFT = '（我把木门推开一条缝）里面透出灯光。\n\n要进去看看吗？'


@pytest.fixture
def story_writer(monkeypatch):
    def run(outputs, *, optional_context=None, packet=None, validator=None):
        calls = []
        notices = []
        pending = iter(outputs)

        async def complete(request, _timeout):
            calls.append(request)
            output = next(pending)
            if isinstance(output, Exception):
                raise output
            if isinstance(output, dict):
                return output
            return {'choices': [{'message': {'content': output}, 'finish_reason': 'stop'}]}

        async def write(stage, data):
            if stage == 'GEMMA_RENDER_NOTICE':
                notices.append(data)

        monkeypatch.setattr(renderer, '_complete', complete)
        monkeypatch.setattr(renderer, 'write', write)
        plan = {
            'bubble_count': 1,
            'bubbles': [{'index': 1, 'parts': [{'kind': 'speech', 'required': ['木门通向内侧']}]}],
            'semantic_packet': {
                'intent': '接续门前的剧情',
                'state': {'emotion': '期待', 'physical': '站着', 'relationship': '熟悉'},
                **(packet or {}),
            },
            'voice_reply': {'enabled': False, 'reason': '文字回复'},
            'reply_language': {'language': 'Chinese', 'reason': '当前中文'},
        }
        context = {
            'interaction_mode': 'virtual_roleplay',
            'story_shortcut_contract': 'server_loaded_core_manuals:shortcut',
            'character_profile': '旅人',
            **(optional_context or {}),
        }
        raw, report = asyncio.run(renderer.render_semantic_reply(
            json.dumps(plan), context, timeout_seconds=5, shortcut_validator=validator,
        ))
        envelope, _ = reply_envelope(raw, preserve_text=True)
        return '\n\n'.join(render_envelope_parts(json.loads(envelope))), report, calls, notices

    return run


def test_rewrites_violating_story_once(story_writer):
    delivered, report, calls, notices = story_writer([FIRST_DRAFT, FIXED_DRAFT])
    assert delivered == FIXED_DRAFT
    assert report['status'] == 'rendered' and report['attempts'] == len(calls) == 2
    assert ROLEPLAY_WRITING + '\n' + STORY_PROGRESSION_WRITING in calls[0]['messages'][0]['content']
    assert calls[1]['messages'][-2] == {'role': 'assistant', 'content': FIRST_DRAFT}
    assert '最多两句且气泡不相邻' in calls[1]['messages'][-1]['content']
    notice, = notices
    assert notice['reason'] == 'story_question_limit' and notice['attempt'] == 1
    assert notice['total_questions'] == 2 and notice['consecutive_question_bubbles'] == 2


def test_second_valid_story_still_over_budget_is_delivered(story_writer):
    second_draft = '你听见门轴响了吗？\n\n要我先进去吗？'
    delivered, report, calls, notices = story_writer([FIRST_DRAFT, second_draft])
    assert delivered == second_draft
    assert report['status'] == 'rendered' and report['attempts'] == len(calls) == 2
    assert [(notice['reason'], notice['attempt']) for notice in notices] == [
        ('story_question_limit', 1), ('story_question_limit', 2),
    ]


@pytest.mark.parametrize('rewrite', [
    TimeoutError('local model timeout'),
    RuntimeError('local model transport failure'),
    {'choices': [{'message': {'content': '我推开木门。'}, 'finish_reason': 'length'}]},
    '   ',
    '嗨，我推开木门了。😊',
    '我做了本轮附约禁止的操作。',
])
def test_rewrite_failure_keeps_original_valid_draft(story_writer, rewrite):
    def validator(data):
        return '不符合业务约束' if '附约禁止' in render_envelope_parts(data)[0] else None

    delivered, report, calls, notices = story_writer([FIRST_DRAFT, rewrite], validator=validator)
    assert delivered == FIRST_DRAFT
    assert report['status'] == 'rendered' and report['attempts'] == len(calls) == 2
    assert [(notice['reason'], notice['attempt']) for notice in notices] == [
        ('story_question_limit', 1), ('story_question_rewrite_failed', 2),
    ]


def test_one_story_question_needs_no_rewrite(story_writer):
    delivered, _, calls, notices = story_writer([FIXED_DRAFT])
    assert delivered == FIXED_DRAFT
    assert len(calls) == 1 and not notices
    assert STORY_PROGRESSION_WRITING in calls[0]['messages'][0]['content']


@pytest.mark.parametrize(('context', 'packet', 'draft', 'expected'), [
    ({'story_shortcut_contract': None}, {}, FIRST_DRAFT, FIRST_DRAFT),
    ({}, {'physical_scene': {'describe_posture_only': True, 'body_placements': []}}, FIRST_DRAFT, FIRST_DRAFT),
    ({'description_shortcut_contract': 'server_loaded_core_manuals:shortcut', 'description_kind': 'body_state'}, {},
     '我想挺直身体？\n\n我还是站着？\n\n（我听着自己的呼吸）',
     '（我想挺直身体？）\n\n（我还是站着？）\n\n（我听着自己的呼吸）'),
])
def test_non_story_writer_modes_are_unchanged(story_writer, context, packet, draft, expected):
    delivered, _, calls, notices = story_writer([draft], optional_context=context, packet=packet)
    assert delivered == expected
    assert len(calls) == 1 and not notices
    assert STORY_PROGRESSION_WRITING not in calls[0]['messages'][0]['content']
