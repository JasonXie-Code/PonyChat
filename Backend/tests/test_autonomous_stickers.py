"""Agent-selected attachments must be real, scoped candidates and staged only."""
import asyncio
import importlib
import json
from pathlib import Path
import sys
from types import ModuleType, SimpleNamespace

import pytest


root = 'autonomous_stickers_under_test'
package = ModuleType(root)
package.__path__ = [str(Path(__file__).parents[1] / 'chat_modules')]
sys.modules[root] = package
stickers = importlib.import_module(root + '.autonomous_stickers')
normal = importlib.import_module(root + '.autonomous_normal')
delivery = importlib.import_module(root + '.semantic_delivery')
renderer = importlib.import_module(root + '.semantic_reply_renderer')
units_module = importlib.import_module(root + '.assistant_units')


def make_tools(rows=None):
    async def loader(query, tags, selected):
        return rows if rows is not None else [{'ref': 'platform:a', 'asset_id': 'a', 'name': '打招呼',
                                              'detail': '碧琪捧着脸笑', 'image_text': '你好呀'}]

    def attachment(candidate, request):
        return {'type': 'sticker', 'asset_id': candidate['asset_id'], 'url': '/api/admin/assets/a/file',
                'name': candidate.get('name'),
                'metadata': {'request_id': request['request_id'], 'detail': candidate.get('detail'),
                             'image_text': candidate.get('image_text')}}

    return stickers.AgentStickerTools(loader, attachment)


def run(coroutine):
    return asyncio.run(coroutine)


def test_sticker_cannot_be_fabricated_or_selected_before_search():
    tools = make_tools()
    with pytest.raises(stickers.HarnessToolValidationError, match='先search'):
        run(tools.stage({'asset_ref': 'platform:a'}))
    run(tools.search({'query': '开心'}))
    with pytest.raises(stickers.HarnessToolValidationError, match='实际返回'):
        run(tools.stage({'asset_ref': 'https://untrusted.example/image.png'}))


def test_staged_sticker_reuses_existing_attachment_units_and_preserves_text_count():
    tools = make_tools()
    run(tools.search({'query': '打招呼'}))
    result = run(tools.stage({'asset_ref': 'platform:a', 'placement': 'before_text'}))
    assert result['staged'] is True
    assert result['sticker'] == {'name': '打招呼', 'description': '碧琪捧着脸笑', 'image_text': '你好呀'}
    assert delivery.semantic_delivery_attachments(
        sticker_tools=tools, history_image_tools=None, web_image_tools=None, bubble_count=1,
    ) == [{'type': 'sticker', 'status': 'staged', 'position': 'before_text', **result['sticker']}]
    run(tools.stage({'asset_ref': 'platform:a', 'placement': 'before_text'}))  # Idempotent within one turn.
    request = SimpleNamespace()
    tools.apply_to_request(request)
    units = units_module.build_assistant_units('第一段\n\n第二段',
        reply_sequence=request._assistant_reply_sequence,
        attachment_by_request_id=request._assistant_asset_by_request_id,
        fallback_attachments=request._assistant_asset_attachments)
    assert [u['type'] for u in units] == ['asset', 'text', 'text']
    assert units[0]['attachment']['asset_id'] == 'a'


def test_sticker_receipt_supersedes_a_refusal_without_erasing_conversation_context():
    refusal = '既然碧琪现在没法直接变出一个真实的表情包，那就用心情来代替。'
    quoted = '用户引用了“我没法发送表情包，你先等等”。'
    prior = '碧琪上次发不出表情包。'
    attachment = {'type': 'sticker', 'status': 'staged', 'name': '打招呼', 'position': 'after_text'}
    part = {'required': [refusal, '碧琪刚刚发送了表情包，开心地和用户打招呼。', quoted],
            'optional': {'preferred': [prior], 'allowed': ['选了捧脸笑的图来回应用户的玩笑。']}}
    plan = {'semantic_packet': {'intent': refusal, 'verbatim': ['我没法发送表情包']},
            'bubbles': [{'parts': [part]}]}
    delivery.reconcile_media_plan(plan, [attachment])
    assert '没法' not in plan['semantic_packet']['intent']
    assert plan['semantic_packet']['verbatim'] == ['我没法发送表情包']
    assert part['required'] == ['开心地和用户打招呼。', quoted]
    assert part['optional'] == {'preferred': [prior], 'allowed': ['选了捧脸笑的图来回应用户的玩笑。']}


@pytest.mark.parametrize('text,expected', [
    ('既然我现在没法直接变出一个真实的表情包给你看，那我就用我的心情来代替啦！', True),
    ('我现在不能发送表情包。', True),
    ('I can’t send a sticker here.', True),
    ('你说“我没法发送表情包，你先等等”。', False),
    ('刚才没发出表情包，这次给你！', False),
    ('找不到同款表情包，我给你发个类似的。', False),
    ('我发不了动图表情包，这张是静态的。', False),
    ('只能发一张表情包，给你这张！', False),
    ('这个表情包我没法描述，你自己看吧。', False),
    ('给你这张！', False),
])
def test_only_unqualified_current_sticker_denial_conflicts_with_actual_selection(text, expected):
    assert delivery.conflicting_sticker_delivery_claim(text, [{'type': 'sticker'}]) is expected
    assert delivery.conflicting_sticker_delivery_claim(text, [{'type': 'web_image', 'purpose': 'sticker'}]) is expected
    assert not delivery.conflicting_sticker_delivery_claim(text, [])
    assert not delivery.conflicting_sticker_delivery_claim(text, [{'type': 'web_image', 'purpose': 'image'}])


def test_empty_catalog_or_explicit_decline_does_not_claim_a_selected_sticker():
    empty = make_tools([])
    assert run(empty.search({}))['candidates'] == []
    request = SimpleNamespace()
    empty.apply_to_request(request)
    assert request._assistant_asset_attachments == []
    tools = make_tools()
    run(tools.search({}))
    run(tools.stage({'asset_ref': 'platform:a'}))
    result = run(tools.stage({'asset_ref': '', 'reason': '候选不适合本轮语境'}))
    assert result['staged'] is False
    request = SimpleNamespace()
    tools.apply_to_request(request)
    assert request._assistant_asset_attachments == []


def test_invalid_position_cannot_leave_a_staged_attachment():
    tools = make_tools()
    run(tools.search({}))
    with pytest.raises(stickers.HarnessToolValidationError):
        run(tools.stage({'asset_ref':'platform:a', 'after_bubble_index':-1}))
    request = SimpleNamespace()
    tools.apply_to_request(request)
    assert request._assistant_asset_attachments == []


def test_explicit_sticker_request_is_agent_owned_without_post_output_retry():
    selected = make_tools()
    calls = []
    reply = {'bubble_count': 1, 'bubbles': [{'index': 1, 'type': 'text', 'purpose': 'reply',
             'parts': [{'kind': 'speech', 'text': '你好呀！'}]}], 'used_facts': []}
    reply.update(voice_reply={'enabled':False,'reason':'文字回复'},
                 reply_language={'language':'Chinese','reason':'当前用户语言'})

    async def runner(prompt, config, tools, **kwargs):
        calls.append(json.loads(prompt))
        return {'finish_reason': 'completed', 'final_response': json.dumps(reply), 'llm_api_calls': 1}

    result = run(normal.run_autonomous_turn(
        messages=[{'role': 'user', 'content': '发一张表情包'}], character_profile='紫悦', environment='',
        model_config={}, sticker_tools=selected, harness_runner=runner))
    assert len(calls) == 1 and result['sticker_completion_repairs'] == 0
    assert result['tool_trace'] == []


@pytest.mark.parametrize('medium, found, expected_text', [
    ('sticker', True, '嘿嘿，给你这张！'),
    ('sticker', False, '这次没找到合适的表情包。'),
    ('emoji', True, '给你一个笑脸！😊'),
])
def test_expression_turn_matches_delivered_units_and_remembers_who_sent_stickers(monkeypatch, medium, found, expected_text):
    selected = make_tools(None if found else [])
    history = [
        {'role': 'user', 'message_id': 'u1', 'content': '', 'attachments': [
            {'type': 'sticker', 'name': '用户的小熊'},
        ]},
        {'role': 'assistant', 'message_id': 'a1', 'speaker_name': '碧琪', 'content': '', 'attachments': [
            {'type': 'sticker', 'name': '碧琪的笑脸', 'delivery_status': 'sent'},
        ]},
        {'role': 'user', 'message_id': 'u2', 'content': '发一个表情包给我看。' if medium == 'sticker' else '发一个笑脸 Emoji 给我。'},
    ]
    reply = {
        'bubble_count': 1,
        'bubbles': [{'index': 1, 'type': 'text', 'purpose': 'reply', 'parts': [
            {'kind': 'speech', 'required': [], 'optional': {'preferred': [], 'allowed': []}},
        ]}],
        'semantic_packet': {'intent': '按用户请求发送一个表情',
                            'state': {'emotion': '开心', 'physical': '', 'relationship': ''}, 'verbatim': [],
                            'forbidden': {'literal': [], 'semantic': []}, 'emoji_policy': 'forbidden'},
        'used_facts': [],
        'voice_reply': {'enabled': False, 'reason': '文字回复'},
        'reply_language': {'language': 'Chinese', 'reason': '当前用户语言'},
    }

    async def runner(prompt, config, tools, **kwargs):
        arguments = {'medium': medium, 'use': 'requested'}
        if medium == 'emoji':
            arguments['emoji_options'] = ['😊']
        approved = await tools['decide_chat_expression'].callback(arguments)
        assert approved['approved']
        if medium == 'sticker':
            candidates = await tools['search_stickers'].callback({'query': '笑脸'})
            assert bool(candidates['candidates']) is found
            if found:
                staged = await tools['stage_sticker'].callback({'asset_ref': candidates['candidates'][0]['ref']})
                assert staged['staged']
        return {'finish_reason': 'completed', 'final_response': json.dumps(reply), 'llm_api_calls': 1}

    async def complete(request, _timeout):
        content = request['messages'][-1]['content']
        marker = '<director_note>\n'
        start = content.index(marker) + len(marker)
        material = json.loads(content[start:content.index('\n</director_note>', start)])
        turns = [m for m in request['messages'][1:] if '[附件：' in m['content']]
        assert [m['role'] for m in turns] == ['user', 'assistant']
        assert json.dumps({'type': 'sticker', 'purpose': 'sticker'}, ensure_ascii=False) in turns[0]['content']
        assert 'delivery_status' not in turns[0]['content']
        assert '碧琪的笑脸' in turns[1]['content'] and '"delivery_status": "sent"' in turns[1]['content']
        if medium == 'sticker' and found:
            assert material['delivery']['attachments'][0]['name'] == '打招呼'
        else:
            assert material['delivery']['attachments'] == []
        if medium == 'emoji':
            assert material['delivery']['emoji_options'] == ['😊']
        return {'choices': [{'message': {'content': expected_text}, 'finish_reason': 'stop'}]}

    monkeypatch.setattr(renderer, '_complete', complete)
    result = run(normal.run_autonomous_turn(
        messages=history, character_profile='碧琪', environment='',
        model_config={renderer.RENDERER_CONFIG_KEY: renderer.MODEL}, sticker_tools=selected, harness_runner=runner,
    ))
    assert result['reply_renderer']['status'] == 'rendered'
    envelope = json.loads(result['envelope'])
    text = envelope['bubbles'][0]['parts'][0]['text']
    assert text == expected_text
    request = SimpleNamespace()
    selected.apply_to_request(request, result['bubble_count'])
    units = units_module.build_assistant_units(
        text, reply_sequence=request._assistant_reply_sequence,
        attachment_by_request_id=request._assistant_asset_by_request_id,
        fallback_attachments=request._assistant_asset_attachments,
    )
    assert [unit['type'] for unit in units] == (['text', 'asset'] if medium == 'sticker' and found else ['text'])


@pytest.mark.parametrize('text,expected', [
    ('请把刚才那张表情包再发给我', True), ('再发一次那张', True),
    ('那张图真好看', False), ('不要再发刚才那张表情包', False),
    ('再给我讲一个笑话', False), ('再发一张新的表情包', False),
])
def test_only_an_explicit_repeat_reference_can_bypass_image_cooldown(text, expected):
    assert stickers.explicitly_requests_sticker_repeat(text) is expected


@pytest.mark.parametrize('repeat', [False, True])
def test_real_loader_uses_turn_history_cooldown_unless_user_requests_repeat(monkeypatch, repeat):
    observed = {}
    assets = ModuleType(root + '.assets')

    async def recall(request, **kwargs):
        observed.update(kwargs)
        return []

    async def recent_db(**kwargs):
        return ['db-recent']

    assets._candidate_to_attachment = lambda *args: None
    assets._preferred_character_name_terms = lambda *args: []
    assets._recall_platform_candidates = recall
    assets._recent_asset_ids_from_db = recent_db
    assets._recent_asset_ids_from_messages = lambda *args: ['recent']
    monkeypatch.setitem(sys.modules, assets.__name__, assets)
    rows = [
        {'role': 'assistant', 'content': '', 'attachments': [{'type': 'sticker', 'asset_id': 'older-in-window'}]},
        {'role': 'user', 'content': '请再发刚才那张表情包' if repeat else '你看这个笑话'},
    ]
    tools = stickers.make_sticker_tools(username='alice', character_id='twilight', profile='', recent_messages=rows)
    run(tools.search({'query': '开心'}))
    assert observed['cooldown_asset_ids'] == (set() if repeat else {'recent', 'db-recent', 'older-in-window'})
