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
    '麦托什|思考：这些听起来像是很复杂的魔法，他会用简单的词回应。|\n不太懂。',
    '内部思考：先确认用户意图再回复。\n\n好的。',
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


@pytest.mark.asyncio
async def test_character_cognitive_meta_and_species_cadence_anchors_forwarded(completion):
    requests, result = completion
    result['choice'] = model_choice('嗯。')
    reply, trace, _ = await local_reply(context_extra={
        'character_profile': '名称：麦托什\n种族：陆马\n性格：寡言、稳重、可靠',
        'character_cognitive_meta': {'species': '陆马', 'gender': '雄性'},
    })
    assert reply is not None and trace['route_path'] == 'fast_path_12b'
    anchors = json.loads(requests[0][1]['messages'][1]['content'])['角色体态与节奏锚点']
    assert anchors['物种'] == '陆马'
    assert '无翅膀不会飞' in anchors['体态边界'] and '飞过去' in anchors['体态边界']
    assert '极简寡言' in anchors['表达节奏']
    assert '小马国非现代世界' in anchors['世界观边界']
    assert '独立个体' in anchors['互动立场']

    requests.clear()
    result['choice'] = model_choice('好的，我帮你把明天日程理顺。')
    reply_ai, trace_ai, _ = await local_reply(context_extra={
        'character_profile': '名称：小助\n身份：全能现代个人效率与知识助手\n种族：人类\n性格：耐心、专业、乐于助人',
        'character_cognitive_meta': {'species': '人类'},
    })
    assert reply_ai is not None and trace_ai['route_path'] == 'fast_path_12b'
    ai_anchors = json.loads(requests[0][1]['messages'][1]['content'])['角色体态与节奏锚点']
    assert ai_anchors['物种'] == '人类'
    assert '体态边界' not in ai_anchors
    assert '表达节奏' not in ai_anchors
    assert '世界观边界' not in ai_anchors
    assert '互动立场' not in ai_anchors


@pytest.mark.asyncio
@pytest.mark.parametrize('leaked_im_output', [
    '（微微侧过头，目光落在你身上，语气平稳且准确。）\n\n没关系，我们就跳过那件事。',
    '嗯哼……（轻轻地垂下头，眼睛微微眨了一下，声音很轻）',
    '（有些好奇地凑过去，眼睛亮晶晶的）\n\n嘿，发什么呆呢？',
    '（我正趴在旁边，歪着头看着你，尾巴尖轻轻扫过地板。）\n\n怎么了？',
])
async def test_im_action_bracket_leak_triggers_fallback_in_instant_messaging(completion, leaked_im_output):
    _, result = completion
    result['choice'] = model_choice(leaked_im_output)
    reply, trace, _ = await local_reply()
    assert reply is None
    assert trace['route_path'] == 'fallback_dual'
    assert trace['fallback_reason'] == 'im_action_bracket_leak'


@pytest.mark.asyncio
async def test_benign_im_parenthetical_and_roleplay_action_brackets_remain_allowed(completion):
    _, result = completion
    result['choice'] = model_choice('既然不提了，那就不打扰你了（虽然我很好奇是什么事）。')
    reply_im, trace_im, _ = await local_reply()
    assert reply_im is not None and trace_im['route_path'] == 'fast_path_12b'

    result['choice'] = model_choice('（微微侧过头看着你）外头风挺大的。')
    reply_rp, trace_rp, _ = await local_reply(context_extra={
        'current_scene': {'fields': {'interaction_mode': {'value': 'virtual_roleplay'}, 'location': {'value': '屋檐下'}}},
    })
    assert reply_rp is not None and trace_rp['route_path'] == 'fast_path_12b'


@pytest.mark.parametrize(('text', 'context', 'request_obj', 'expected'), [
    # Ordinary temp group auto-continue turn -> fast path eligible!
    (
        '@玉琪派',
        {'recent_raw_messages': [{'role': 'assistant', 'speaker_character_id': 'marble_pie__u_1', 'content': '我准备好了。'}]},
        SimpleNamespace(_normal_temp_group_auto_continue=True, _temp_group_active_for_turn=True, reply_character_id='pinkie_pie__u_1'),
        None,
    ),
    # Active temp group user turn with 你们几个 / 你俩 -> fast path eligible!
    (
        '@云宝 @珍奇 你们几个说说派对主题想法吧！',
        {},
        SimpleNamespace(_temp_group_active_for_turn=True, reply_character_id='rainbow_dash__u_1'),
        None,
    ),
    # Escalation triggers MUST still pre-escalate inside temp group chat!
    (
        '@玉琪派',
        {'reply_constraints': {'system_instruction': {'kind': 'story'}}},
        SimpleNamespace(_normal_temp_group_auto_continue=True, _temp_group_active_for_turn=True, reply_character_id='pinkie_pie__u_1'),
        'instruction',
    ),
    (
        '@玉琪派',
        {'description_shortcut_contract': 'thought'},
        SimpleNamespace(_temp_group_active_for_turn=True, reply_character_id='marble_pie__u_1'),
        'instruction',
    ),
    (
        '帮我搜一下今天的新闻',
        {},
        SimpleNamespace(_temp_group_active_for_turn=True, reply_character_id='pinkie_pie__u_1'),
        'search',
    ),
    (
        '给我完整原版歌词',
        {},
        SimpleNamespace(_temp_group_active_for_turn=True, reply_character_id='pinkie_pie__u_1'),
        'source',
    ),
    (
        '发一张小马镇的照片',
        {},
        SimpleNamespace(_temp_group_active_for_turn=True, reply_character_id='pinkie_pie__u_1'),
        'media',
    ),
    (
        '用语音回复我',
        {},
        SimpleNamespace(_temp_group_active_for_turn=True, reply_character_id='pinkie_pie__u_1'),
        'voice',
    ),
    (
        '还记得上次在碧水湖划船吗',
        {'continuity_memory_matches': [{'content': '我和大家在碧水湖划船。'}]},
        SimpleNamespace(_temp_group_active_for_turn=True, reply_character_id='pinkie_pie__u_1'),
        'memory_hit',
    ),
    (
        '轻轻亲吻你的额头',
        {'current_scene': {'fields': {'interaction_mode': {'value': 'virtual_roleplay'}}}},
        SimpleNamespace(_temp_group_active_for_turn=True, reply_character_id='pinkie_pie__u_1'),
        'relationship_signal',
    ),
])
def test_temp_group_fast_path_eligibility_and_escalation_triggers(text, context, request_obj, expected):
    assert router.pre_escalation_reason(context, text, delivery={}, request=request_obj) == expected


@pytest.mark.asyncio
async def test_temp_group_fast_path_prompt_filtering_prefix_strip_and_cut_in(completion):
    requests, result = completion
    result['choice'] = model_choice('[发言者：云宝] （我拍着翅膀冲过来）太慢了珍奇，空中赛道才够劲！')
    group_chat = {
        'temp_group_active': True,
        'auto_continue': True,
        'main_character': {'id': 'pinkie_pie__u_1', 'name': '碧琪'},
        'current_speaker': {'id': 'rainbow_dash__u_1', 'name': '云宝'},
        'participants': [
            {'id': 'pinkie_pie__u_1', 'name': '碧琪', 'is_primary': True},
            {'id': 'rainbow_dash__u_1', 'name': '云宝', 'is_primary': False},
            {'id': 'rarity__u_1', 'name': '珍奇', 'is_primary': False},
        ],
        'last_speaker': {'id': 'rarity__u_1', 'name': '珍奇'},
        'cut_in': {'interrupted_speaker': '珍奇', 'hook': '要铺满丝绸和水晶吊灯'},
        'chronological_messages': [
            {'role': 'user', 'content': '秘密心理测试', 'system_instruction': 'thought'},
            {'role': 'assistant', 'content': '（这是私密内心独白，不能泄漏给群聊）', 'speaker_character_id': 'pinkie_pie__u_1', 'speaker_name': '碧琪'},
            {'role': 'user', 'content': '@云宝 @珍奇 聊聊派对主题！'},
            {'role': 'assistant', 'content': '我们要铺满丝绸和水晶吊灯！', 'speaker_character_id': 'rarity__u_1', 'speaker_name': '珍奇'},
            {'role': 'assistant', 'content': '我觉得先听听大家怎么说。', 'speaker_character_id': 'rainbow_dash__u_1', 'speaker_name': '云宝'},
        ],
    }
    reply, trace, _ = await local_reply(
        text='@云宝 @珍奇 聊聊派对主题！',
        context_extra={
            'character_profile': '名称：云宝\n种族：飞马\n性格：直率爽朗、好胜',
            'group_chat': group_chat,
            'current_scene': {
                'fields': {
                    'interaction_mode': {'value': 'virtual_roleplay'},
                    'location': {'value': '小马镇 · 方糖甜点屋二楼'},
                    'user_position': {'value': '坐在圆桌旁'},
                    'character_position': {'value': '盘旋在桌边半空'},
                    'contact': {'value': '无接触'},
                }
            },
        },
    )
    assert reply is not None
    assert trace['route_path'] == 'fast_path_12b'
    rendered = render_envelope(json.loads(reply.envelope))
    assert '[发言者：云宝]' not in rendered
    assert '空中赛道才够劲' in rendered

    sys_prompt = requests[0][1]['messages'][0]['content']
    material = json.loads(requests[0][1]['messages'][1]['content'])
    assert '当前是临时群聊' in sys_prompt
    assert '本轮为群聊即时插话' in sys_prompt
    assert material['参与者']['assistant']['display_name'] == '云宝'
    assert material['已确认场景']['location'] == '小马镇 · 方糖甜点屋二楼'
    assert material['已确认场景']['interaction_mode'] == 'virtual_roleplay'
    recent_contents = [r['content'] for r in material['近期对话']]
    assert not any('私密内心独白' in c for c in recent_contents)
    assert any('[发言者：珍奇] 我们要铺满丝绸和水晶吊灯！' == c for c in recent_contents)
    assert any(c == '我觉得先听听大家怎么说。' for c in recent_contents)
    assert '当前群聊任务' in material and '珍奇' in material['当前群聊任务']


@pytest.mark.asyncio
async def test_temp_group_fast_path_im_guard_and_stray_english_auto_rewrite(monkeypatch):
    calls = []

    class MultiResponseClient:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def post(self, url, *, json, **kwargs):
            calls.append(json)
            req = httpx.Request('POST', url)
            if len(calls) == 1:
                content = '这个方案太 super cozy 啦，我举双蹄赞成！'
            else:
                content = '这个方案太暖和舒服啦，我举双蹄赞成！'
            return httpx.Response(200, request=req, json={
                'choices': [model_choice(content)],
                'usage': {'prompt_tokens': 30, 'completion_tokens': 15},
                'timings': {'predicted_n': 15},
            })

    monkeypatch.setattr(router.httpx, 'AsyncClient', MultiResponseClient)
    group_chat = {
        'temp_group_active': True,
        'auto_continue': True,
        'main_character': {'id': 'pinkie_pie__u_1', 'name': '碧琪'},
        'current_speaker': {'id': 'pinkie_pie__u_1', 'name': '碧琪'},
        'participants': [
            {'id': 'pinkie_pie__u_1', 'name': '碧琪', 'is_primary': True},
            {'id': 'marble_pie__u_1', 'name': '玉琪派', 'is_primary': False},
        ],
        'last_speaker': {'id': 'marble_pie__u_1', 'name': '玉琪派'},
    }
    reply, trace, notices = await local_reply(
        text='@玉琪派',
        context_extra={
            'character_profile': '名称：碧琪\n种族：陆马\n性格：热情开朗',
            'group_chat': group_chat,
            'current_scene': {'fields': {'interaction_mode': {'value': 'instant_messaging'}}},
        },
    )
    assert reply is not None
    assert trace['route_path'] == 'fast_path_12b'
    assert trace.get('stray_en_repaired') == 1
    assert len(calls) == 2
    rendered = render_envelope(json.loads(reply.envelope))
    assert 'super' not in rendered and 'cozy' not in rendered
    assert '暖和舒服' in rendered
    assert any(n[1]['reason'] == 'stray_semantic_english' for n in notices)
