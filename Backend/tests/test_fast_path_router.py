import asyncio
import json
from types import SimpleNamespace

import httpx
import pytest

from Backend.chat_modules import fast_path_router as router
from Backend.chat_modules.autonomous_normal import run_autonomous_turn
from Backend.chat_modules.autonomous_reply import render_envelope


@pytest.mark.parametrize(('text', 'context', 'extra', 'reason'), [
    ('湖边划船那个细节呢？', {'continuity_memory_matches': [{'text': '碧水湖划船'}]}, {}, 'memory_hit'),
    ('浅灰色那条后来如何？', {'continuity_history_matches': [{'text': '旧围巾'}]}, {}, 'memory_hit'),
    ('早上好。', {'recent_emotional_carryover': {'unresolved': True}}, {}, 'emotion_carryover'),
    ('我来了。', {'relationship_state': {'relationship_stage': 'in_conflict'}}, {}, 'relationship_state'),
    ('我来了。', {'relationship_state': {'user_pressure_level': 'high'}}, {}, 'relationship_state'),
    ('我们以后就不只是朋友了。', {}, {}, 'relationship_signal'),
    ('你排在她后面。', {}, {}, 'relationship_signal'),
    ('你可真会画大饼。', {}, {}, 'relationship_signal'),
    ('半小时后提醒我去拿快递', {}, {}, 'schedule'),
    ('明天天气怎么样？', {}, {}, 'live_fact'),
    ('请搜一下这条公告。', {}, {}, 'search'),
    ('给我完整原版歌词。', {}, {}, 'source'),
    ('79 × 24 等于几？', {}, {}, 'precision'),
    ('找一张壁纸。', {}, {}, 'media'),
    ('看看这个。', {'current_images_available': True}, {}, 'media'),
    ('用语音回复。', {}, {}, 'voice'),
    ('继续说。', {}, {'delivery': {'voice_reply': True}}, 'voice'),
    ('让她的灵魂现身。', {}, {}, 'lifecycle'),
    ('接着来。', {}, {'business_tools': SimpleNamespace(death_expected=True)}, 'lifecycle'),
    ('请掷个骰子。', {}, {}, 'random_event'),
    ('接着。', {'reply_constraints': {'system_instruction': {'kind': 'random_event'}}}, {}, 'instruction'),
    ('说说看。', {'description_shortcut_contract': 'thought'}, {}, 'instruction'),
    ('大家好。', {}, {'request': SimpleNamespace(reply_character_ids=['a', 'b'])}, 'group'),
    ('别回复我。', {}, {}, 'delivery_request'),
    ('Bonjour.', {}, {}, 'language'),
    ('Hello, how are you?', {}, {}, None),
    ('我今天喝了一杯热茶。', {'recent_emotional_carryover': {'unresolved': False}}, {}, None),
    ('（望着窗外的雨滴）小雨敲在玻璃上。', {'current_scene': {'fields': {}}}, {}, None),
    # Weak generic bigram or participant-name overlap must NOT falsely block fast path.
    ('今天觉得有点累，慢慢休息一下吧。', {
        'character_profile': '名称：紫悦\n性格认真。',
        'continuity_memory_matches': [{'content': '紫悦今天觉得有点困，慢慢整理了一下笔记。'}],
        'continuity_history_matches': [{'messages': [{'content': '今天感觉有点累，休息一下吧。'}]}],
    }, {}, None),
    ('紫悦，今晚吃什么呀？', {
        'character_profile': '名称：紫悦\n性格认真。',
        'continuity_memory_matches': [{'content': '紫悦今晚在图书馆看书。'}],
    }, {}, None),
    # Implicit concrete distant memory recalls (M01 / M02) MUST still escalate.
    ('傍晚散步又走回碧水湖边了，水面起风挺凉快的。', {
        'continuity_memory_matches': [{'content': '我和对方在碧水湖边一起划船看晚霞。'}],
    }, {}, 'memory_hit'),
    ('天气一下转凉了，衣柜最里面好像还压着几条旧围巾。', {
        'continuity_memory_matches': [{'content': '对方曾送过我一条浅灰色的旧围巾，收在衣柜里。'}],
    }, {}, 'memory_hit'),
    # Calm/warm/happy emotion carryover (even legacy unresolved=True) must NOT block fast path.
    ('早上好呀，今天精神不错。', {
        'recent_emotional_carryover': {'emotion': 'calm, warm, quietly content', 'inner_stance': '', 'unresolved': True},
    }, {}, None),
    ('今天过得挺开心的。', {
        'recent_emotional_carryover': {'emotion': 'flustered, warm, curious', 'inner_stance': 'character is cheerful and relaxed', 'unresolved': True},
    }, {}, None),
    # Genuine negative/unsettled emotion carryover (e.g. S07 missed meteor shower) MUST still escalate.
    ('今晚还想一起看书吗？', {
        'recent_emotional_carryover': {'emotion': '失落、有点委屈，还没缓过来', 'inner_stance': '还在意爽约的事', 'unresolved': True},
    }, {}, 'emotion_carryover'),
    ('没事了吧？', {
        'recent_emotional_carryover': {'emotion': 'startled, hurt, jealous, no longer settled', 'inner_stance': '', 'unresolved': True},
    }, {}, 'emotion_carryover'),
    # Dual semantic_packet preloading of speech must NOT trigger fast-path expression_constraint.
    ('今天心情不错，聊聊天吧。', {'reply_composition': 'semantic_packet'}, {}, None),
])
def test_pre_escalation_is_deterministic(text, context, extra, reason):
    assert router.pre_escalation_reason(context, text, **{'delivery': {}, **extra}) == reason


@pytest.fixture
def completion(monkeypatch):
    requests = []
    result = {}

    class Client:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def post(self, url, *, json, **kwargs):
            requests.append((url, json))
            if result.get('raises'):
                raise result['raises']
            request = httpx.Request('POST', url)
            if url.endswith('/tokenize'):
                raise AssertionError('fast path must not call blocking /tokenize')
            return httpx.Response(200, request=request, json={
                'choices': [result['choice']],
                'usage': result.get('usage', {'prompt_tokens': 20, 'completion_tokens': 10}),
                'timings': result.get('timings', {'predicted_n': 10}),
            })

    monkeypatch.setattr(router.httpx, 'AsyncClient', Client)
    return requests, result


def model_choice(content, *, finish='stop', calls=None, reasoning=''):
    return {'finish_reason': finish, 'message': {
        'content': content, 'reasoning_content': reasoning, 'tool_calls': calls,
    }}


async def local_reply(*, text='早上好。', context_extra=None, delivery=None):
    context = {'character_profile': '名称：星光\n说话温和。', 'recent_raw_messages': [],
               'current_user_batch': [{'role': 'user', 'content': text}], **(context_extra or {})}
    trace = {}
    notices = []

    async def write(stage, payload):
        notices.append((stage, payload))

    reply = await router.run_fast_reply(context, text, delivery=delivery or {}, preferences='', trace=trace, write=write)
    return reply, trace, notices


@pytest.mark.asyncio
async def test_direct_uses_existing_envelope_and_keeps_reasoning_private(completion, monkeypatch):
    monkeypatch.setenv('PONYCHAT_12B_FAST_PATH_THINKING_BUDGET', '125')
    requests, result = completion
    result['choice'] = model_choice('早上好，来坐一会儿吧。\n\n今天有什么安排？', reasoning='内部思考')
    reply, trace, notices = await local_reply()
    assert reply.bubble_count == 2
    assert '内部思考' not in reply.envelope
    assert '来坐一会儿吧' in render_envelope(json.loads(reply.envelope))
    assert trace['route_path'] == 'fast_path_12b'
    assert trace['thinking_tokens'] == 1
    assert trace['thinking_chars'] == 4
    assert trace['gemma_perf'] == {'predicted_n': 10}
    assert not notices
    assert len(requests) == 1
    assert not any(url.endswith('/tokenize') for url, _ in requests)
    _, request = requests[0]
    assert request['chat_template_kwargs'] == {'enable_thinking': True}
    assert request['reasoning_budget_tokens'] == 125
    assert request['max_tokens'] == 125 + 320
    assert request['min_p'] == 0.05
    assert 'repeat_penalty' not in request


def test_thinking_request_options_max_tokens_headroom(monkeypatch):
    monkeypatch.delenv('PONYCHAT_12B_FAST_PATH_THINKING', raising=False)
    monkeypatch.delenv('PONYCHAT_12B_FAST_PATH_THINKING_BUDGET', raising=False)
    opts = router.thinking_request_options()
    assert opts['reasoning_budget_tokens'] == 120
    assert opts['max_tokens'] == 440
    monkeypatch.setenv('PONYCHAT_12B_FAST_PATH_THINKING', '0')
    opts_off = router.thinking_request_options()
    assert opts_off['chat_template_kwargs'] == {'enable_thinking': False}
    assert opts_off['max_tokens'] >= 320


@pytest.mark.asyncio
@pytest.mark.parametrize('leaked_output', [
    '*Final Polish:* 早上好呀，今天天气真不错。',
    'Option 1: 早上好呀。\n\nOption 2: 早安。',
    'Draft: 早上好呀，今天感觉怎么样？',
    'Thinking: Check user tone and respond warmly.\n\n早上好。',
    'Reasoning: keep reply concise and warm.\n\n早上好。',
    'Analysis: friendly greeting turn.\n\n早上好。',
    'Actually think this should sound much warmer today，早上好呀。',
])
async def test_untagged_english_cot_leak_triggers_fallback_on_chinese_turn(completion, leaked_output):
    _, result = completion
    result['choice'] = model_choice(leaked_output)
    reply, trace, notices = await local_reply()
    assert reply is None
    assert trace['route_path'] == 'fallback_dual'
    assert trace['fallback_reason'] == 'untagged_cot_leak'
    assert not notices


@pytest.mark.asyncio
async def test_few_stray_english_words_still_deliver_and_log_notice(completion):
    _, result = completion
    result['choice'] = model_choice('早安呀，今天感觉 super cozy 呢。')
    reply, trace, notices = await local_reply()
    assert reply is not None
    assert trace['route_path'] == 'fast_path_12b'
    assert [(event, data['reason']) for event, data in notices] == [
        ('GEMMA_RENDER_NOTICE', 'stray_semantic_english'),
    ]


@pytest.mark.asyncio
async def test_english_turn_is_not_rejected_as_untagged_cot(completion):
    _, result = completion
    result['choice'] = model_choice('Good morning! Everything looks calm and bright outside today.')
    reply, trace, notices = await local_reply(text='Hello, how are you?')
    assert reply is not None
    assert trace['route_path'] == 'fast_path_12b'
    assert not notices


@pytest.mark.asyncio
async def test_compact_user_profile_and_participants_forwarded(completion):
    requests, result = completion
    result['choice'] = model_choice('早安，Jason！今天想做什么？')
    reply, trace, notices = await local_reply(context_extra={
        'user_profile': {
            'display_name': 'Jason', 'gender': '男', 'species': '人类', 'age': 24,
            'bio': '不应塞入快速通道的长简介', 'personal_setting': '额外长设定',
        },
    })
    assert reply is not None
    assert trace['route_path'] == 'fast_path_12b'
    assert not notices
    material = json.loads(requests[0][1]['messages'][1]['content'])
    assert material['用户资料'] == {'display_name': 'Jason', 'gender': '男', 'species': '人类', 'age': 24}
    assert material['参与者'] == {
        'user': {'reference': '用户', 'display_name': 'Jason'},
        'assistant': {'reference': '角色', 'display_name': '星光'},
    }


@pytest.mark.asyncio
async def test_thinking_tokens_uses_usage_or_timings_or_local_estimate_without_tokenize(completion):
    requests, result = completion
    # Case 1: absent from usage & timings -> local estimate, zero /tokenize calls
    result['choice'] = model_choice('早安。', reasoning='Check mood and reply warmly in Chinese.')
    result['usage'] = {'prompt_tokens': 20, 'completion_tokens': 10}
    result['timings'] = {'predicted_n': 10}
    reply, trace, _ = await local_reply()
    assert reply is not None
    assert trace['thinking_tokens'] == round(len('Check mood and reply warmly in Chinese.') / 3.5)
    assert len(requests) == 1

    # Case 2: usage.completion_tokens_details.reasoning_tokens present
    requests.clear()
    result['usage'] = {
        'prompt_tokens': 20, 'completion_tokens': 50,
        'completion_tokens_details': {'reasoning_tokens': 37},
    }
    reply, trace, _ = await local_reply()
    assert reply is not None
    assert trace['thinking_tokens'] == 37
    assert len(requests) == 1

    # Case 3: timings.reasoning_n present
    requests.clear()
    result['usage'] = {'prompt_tokens': 20, 'completion_tokens': 50}
    result['timings'] = {'predicted_n': 50, 'reasoning_n': 29}
    reply, trace, _ = await local_reply()
    assert reply is not None
    assert trace['thinking_tokens'] == 29
    assert len(requests) == 1


@pytest.mark.asyncio
async def test_autonomous_normal_wires_request_user_profile_into_fast_path(monkeypatch, completion):
    from Backend.chat_modules import semantic_reply_renderer
    monkeypatch.setenv('PONYCHAT_12B_FAST_PATH_ENABLED', '1')
    requests, result = completion
    result['choice'] = model_choice('早上好，小林！')
    channel = SimpleNamespace(prepare_input=None, try_seal=lambda: True)
    business = SimpleNamespace(
        request=SimpleNamespace(_normal_user_background={'display_name': '小林', 'species': '陆马', 'bio': '忽略'}),
        register=lambda cap: None,
    )
    turn = await run_autonomous_turn(
        messages=[{'role': 'user', 'content': '早上好。', 'message_id': 'u1'}],
        character_profile='名称：紫悦\n性格认真。', environment='', defer_state=True, allow_fast_path=True,
        input_channel=channel, business_tools=business,
        model_config={semantic_reply_renderer.RENDERER_CONFIG_KEY: router.MODEL},
    )
    assert turn['fast_path']['route_path'] == 'fast_path_12b'
    material = json.loads(requests[0][1]['messages'][1]['content'])
    assert material['用户资料'] == {'display_name': '小林', 'species': '陆马'}
    assert material['参与者'] == {
        'user': {'reference': '用户', 'display_name': '小林'},
        'assistant': {'reference': '角色', 'display_name': '紫悦'},
    }


@pytest.mark.asyncio
async def test_three_short_bubbles_deliver_on_fast_path_while_four_fallback(completion):
    _, result = completion
    result['choice'] = model_choice('早安呀！\n\n刚出炉的纸杯蛋糕超香的！\n\n你要不要来一块？')
    reply, trace, _ = await local_reply()
    assert reply is not None
    assert reply.bubble_count == 3
    assert trace['route_path'] == 'fast_path_12b'

    result['choice'] = model_choice('第一句。\n\n第二句。\n\n第三句。\n\n第四句。')
    reply4, trace4, _ = await local_reply()
    assert reply4 is None
    assert trace4['route_path'] == 'fallback_dual'
    assert trace4['fallback_reason'] == 'outside_reply_scope'


@pytest.mark.asyncio
async def test_style_notices_do_not_reject_or_retry(completion, monkeypatch):
    monkeypatch.setattr(router, 'pony_hand_anatomy_violation', lambda *args, **kwargs: True)
    monkeypatch.setattr(router, 'stray_semantic_english_words', lambda *args, **kwargs: ['words'])
    requests, result = completion
    result['choice'] = model_choice('嗨。')
    reply, trace, notices = await local_reply()
    assert reply is not None and trace['route_path'] == 'fast_path_12b'
    assert len(requests) == 1
    assert [(event, data['reason']) for event, data in notices] == [
        ('GEMMA_RENDER_NOTICE', 'pony_hand_anatomy'), ('GEMMA_RENDER_NOTICE', 'stray_semantic_english'),
    ]


@pytest.mark.asyncio
@pytest.mark.parametrize(('answer', 'route'), [
    (model_choice('先等一下。', finish='tool_calls', calls=[
        {'function': {'name': 'escalate_to_deepseek', 'arguments': '{"need_type":"schedule"}'}},
    ]), 'tool_escalate:schedule'),
    (model_choice('', finish='tool_calls'), 'tool_escalate:other'),
    (model_choice('隐藏的<thought>推导</thought>正文'), 'fallback_dual'),
    (model_choice('<|thought|>推导'), 'fallback_dual'),
    (model_choice('<|channel>thought\n推导'), 'fallback_dual'),
    (model_choice('{"name":"escalate_to_deepseek"}'), 'fallback_dual'),
    (model_choice(''), 'fallback_dual'),
    (model_choice('好像', finish='length'), 'fallback_dual'),
    (asyncio.TimeoutError(), 'fallback_dual'),
    (httpx.ConnectError('transport'), 'fallback_dual'),
])
async def test_invalid_completion_is_never_delivered(completion, answer, route):
    _, result = completion
    if isinstance(answer, Exception):
        result['raises'] = answer
    else:
        result['choice'] = answer
    reply, trace, _ = await local_reply()
    assert reply is None
    assert trace['route_path'] == route


@pytest.mark.asyncio
@pytest.mark.parametrize(('enabled', 'seal', 'output', 'fallback'), [
    ('0', True, '早安呀，今天精神不错。', False),
    ('1', False, '早安呀，今天精神不错。', True),
    ('1', None, '早安呀，今天精神不错。', True),
    ('1', True, '<thought>内部</thought>', True),
    ('1', True, '早安呀，今天精神不错。', False),
])
async def test_normal_entry_routes_without_discarding_pending_input(monkeypatch, completion, enabled, seal, output, fallback):
    from Backend.chat_modules import semantic_reply_renderer
    monkeypatch.setenv('PONYCHAT_12B_FAST_PATH_ENABLED', enabled)
    requests, result = completion
    result['choice'] = model_choice(output)
    harnesses = []
    envelope = json.dumps({
        'bubbles': [{'index': 1, 'type': 'text', 'purpose': 'answer_user',
                     'parts': [{'kind': 'speech', 'text': '双模型送达。'}]}],
        'bubble_count': 1, 'reply_language': {'language': 'Chinese', 'reason': 'Chinese user'},
        'voice_reply': {'enabled': False, 'reason': 'text turn'},
    }, ensure_ascii=False)
    async def harness(message, config, tools, **options):
        harnesses.append(options)
        data = json.loads(envelope)
        data['semantic_packet'] = {'intent': 'greet'}
        data['bubbles'][0]['parts'][0] = {'kind': 'speech', 'required': []}
        return {'finish_reason': 'completed', 'final_response': json.dumps(data), 'llm_api_calls': 1}

    async def render(*args, **kwargs):
        return envelope, {'status': 'rendered'}

    monkeypatch.setattr('Backend.chat_modules.autonomous_normal.render_semantic_reply', render)
    channel = SimpleNamespace(prepare_input=None)
    if seal is not None:
        channel.try_seal = lambda: seal
    usage = []
    turn = await run_autonomous_turn(messages=[{'role': 'user', 'content': '早上好。', 'message_id': 'u1'}],
        character_profile='角色小传', environment='', defer_state=True, allow_fast_path=True, input_channel=channel,
        model_config={semantic_reply_renderer.RENDERER_CONFIG_KEY: router.MODEL}, harness_runner=harness,
        usage_sink=usage.append)
    assert turn['llm_api_calls'] == 1 and len(usage) == 1
    assert turn['input_message_ids'] == ['u1']
    if enabled == '0':
        assert not requests and len(harnesses) == 1 and 'fast_path' not in turn
    elif seal is None:
        assert not requests and len(harnesses) == 1
        assert turn['fast_path']['route_path'] == 'pre_escalate:live_input_unsealable'
    elif fallback:
        assert len(harnesses) == 1 and turn['fast_path']['route_path'] == 'fallback_dual'
        if not seal:
            assert turn['fast_path']['fallback_reason'] == 'supplemental_input'
            assert harnesses[0]['input_channel'] is channel
    else:
        assert not harnesses and turn['fast_path']['route_path'] == 'fast_path_12b'
        assert 'emotional_state' not in turn and turn['scene_patch'] is None
