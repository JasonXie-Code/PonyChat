"""单元测试：覆盖表达层 P13 / P11 / P12 / P02 / P01 与高危边界修复。"""
from __future__ import annotations

import asyncio
from copy import deepcopy
import json

import pytest

from Backend.chat_modules import WriterPrompts
from Backend.chat_modules import semantic_reply_renderer as renderer
from Backend.chat_modules.reply_repetition_context import build_reply_repetition_context


def _base_plan(*, verbatim=None, intent='自然回复用户的日常聊天', required=None, forbidden=None):
    return {
        'bubble_count': 1,
        'bubbles': [
            {
                'index': 1,
                'type': 'text',
                'purpose': 'answer_user',
                'parts': [
                    {
                        'kind': 'speech',
                        'required': required if required is not None else ['回应今天的话题'],
                        'optional': {'preferred': [], 'allowed': []},
                    }
                ],
            }
        ],
        'semantic_packet': {
            'intent': intent,
            'state': {'emotion': '平静', 'physical': '放松', 'relationship': '熟悉'},
            'verbatim': verbatim if verbatim is not None else [],
            'forbidden': forbidden if forbidden is not None else {'literal': [], 'semantic': []},
        },
        'voice_reply': {'enabled': False, 'continuation_enabled': False, 'reason': 'text'},
        'reply_language': {'language': 'Chinese', 'continuation_language': 'Chinese', 'reason': 'user'},
        'used_facts': [],
        'followup_decision': {'enabled': False, 'reason': 'wait'},
    }


def _model_response(content: str, finish_reason: str = 'stop') -> dict:
    return {
        'choices': [{'message': {'content': content}, 'finish_reason': finish_reason}],
        'usage': {'prompt_tokens': 64, 'completion_tokens': 24},
    }


def _extract_director_note(request: dict) -> dict:
    content = request['messages'][-1]['content']
    marker = '<director_note>\n'
    start = content.index(marker) + len(marker)
    end = content.index('\n</director_note>', start)
    return json.loads(content[start:end])


def _sent_texts(raw: str) -> list[str]:
    data = json.loads(raw)
    return [part['text'] for bubble in data['bubbles'] for part in bubble['parts']]


# ---------------------------------------------------------------------------
# 1. P13：广义串语/乱码检测（仅记录日志，不重写、不重试、不回退 DeepSeek）
# ---------------------------------------------------------------------------

def test_stray_english_catches_contractions_accents_and_pure_chinese_semantic_notes():
    envelope = json.dumps({
        'bubbles': [{
            'index': 1,
            'type': 'text',
            'purpose': 'answer_user',
            'parts': [{
                'kind': 'speech',
                'text': "我今天 haven't 吃完 PLATES，觉得 Modules 和 Emotions 有点 ticklish，pace 慢一点，datang 还有 todavía，另外 OK 和 eGFR 正常。",
            }],
        }],
        'bubble_count': 1,
    }, ensure_ascii=False)
    leaked = renderer.stray_semantic_english_words(
        envelope,
        reply_language={'language': 'Chinese'},
        verbatim=[],
        semantic_sources=('全中文语义包，不含任何英文词',),
        allowed_sources=('柔柔', '阿岚'),
    )
    for expected in ("haven't", 'PLATES', 'Modules', 'Emotions', 'ticklish', 'pace', 'datang', 'todavía'):
        assert expected in leaked
    assert 'OK' not in leaked
    assert 'eGFR' not in leaked


def test_stray_english_catches_vietnamese_diacritics_and_non_latin_scripts():
    envelope = json.dumps({
        'bubbles': [{
            'index': 1,
            'type': 'text',
            'purpose': 'answer_user',
            'parts': [{
                'kind': 'speech',
                'text': '我刚出门 đón 风，觉得 để 和 là 怪怪的，还冒出 ありがとう、привет、สวัสดี，但是 RetainMe 和 café 保留。',
            }],
        }],
        'bubble_count': 1,
    }, ensure_ascii=False)
    leaked = renderer.stray_semantic_english_words(
        envelope,
        reply_language={'language': 'Chinese'},
        verbatim=['café'],
        semantic_sources=(),
        allowed_sources=('碧琪', 'RetainMe'),
    )
    for expected in ('đón', 'để', 'là', 'ありがとう', 'привет', 'สวัสดี'):
        assert expected in leaked
    assert 'RetainMe' not in leaked
    assert 'café' not in leaked


def test_stray_english_respects_allowed_sources_for_non_latin_scripts():
    envelope = json.dumps({
        'bubbles': [{
            'index': 1,
            'type': 'text',
            'purpose': 'answer_user',
            'parts': [{
                'kind': 'speech',
                'text': '你刚才说的 ありがとう 我听懂了，但 привет 不该冒出来。',
            }],
        }],
        'bubble_count': 1,
    }, ensure_ascii=False)
    leaked = renderer.stray_semantic_english_words(
        envelope,
        reply_language={'language': 'Chinese'},
        verbatim=[],
        semantic_sources=(),
        allowed_sources=('刚才教你一句 ありがとう',),
    )
    assert 'ありがとう' not in leaked
    assert 'привет' in leaked


def test_stray_english_whitelist_does_not_leak_history_or_profile_prose(monkeypatch):
    plan = _base_plan(verbatim=['KeepMe'])
    calls = []
    notices = []

    async def complete(request, _timeout):
        calls.append(request)
        if len(calls) == 1:
            return _model_response('我刚才想起 HistoryLeak 和 ProfileWord，还记着 KeepMe 和 Fluttershy。')
        payload = json.loads(request['messages'][1]['content'])
        assert set(payload['flagged_tokens']) == {'HistoryLeak', 'ProfileWord'}
        return _model_response('not json fallback')

    async def write(stage, data):
        if stage == 'GEMMA_RENDER_NOTICE':
            notices.append(data)

    monkeypatch.setattr(renderer, '_complete', complete)
    monkeypatch.setattr(renderer, 'write', write)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {
            'interaction_mode': 'instant_messaging',
            'character_profile': '名称：柔柔\n英文名：Fluttershy\n性格：温柔，但不要输出 ProfileWord',
            'recent_raw_messages': [{'role': 'user', 'content': '以前聊过 HistoryLeak'}],
            'current_user_batch': [{'role': 'user', 'content': '记着 KeepMe 就好'}],
        },
        timeout_seconds=8,
    ))
    assert report['status'] == 'rendered'
    assert report['attempts'] == 1
    assert len(calls) == 2
    assert _sent_texts(raw) == ['我刚才想起 HistoryLeak 和 ProfileWord，还记着 KeepMe 和 Fluttershy。']
    assert notices and notices[0]['reason'] == 'foreign_token_review_fallback'
    assert set(notices[0]['words']) == {'HistoryLeak', 'ProfileWord'}


def test_stray_english_reviews_per_bubble_and_never_falls_back_to_deepseek_when_stubborn(monkeypatch):
    plan = _base_plan()
    calls = []
    notices = []

    async def complete(request, _timeout):
        calls.append(request)
        if len(calls) == 1:
            return _model_response('这碗汤今天真是 PLATES 还有 todavía 呢。')
        return _model_response(json.dumps({
            'verdict': 'rewrite',
            'rewritten_text': '这碗汤今天真是 PLATES 还有 todavía 呢。',
        }, ensure_ascii=False))

    async def write(stage, data):
        if stage == 'GEMMA_RENDER_NOTICE':
            notices.append(data)

    monkeypatch.setattr(renderer, '_complete', complete)
    monkeypatch.setattr(renderer, 'write', write)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {'interaction_mode': 'instant_messaging', 'character_profile': '名称：苹果嘉儿'},
        timeout_seconds=8,
    ))
    assert report['status'] == 'rendered'
    assert report['attempts'] == 1
    assert len(calls) == 2
    assert _sent_texts(raw) == ['这碗汤今天真是 PLATES 还有 todavía 呢。']
    assert notices == [{
        'kind': 'gemma_render_notice',
        'reason': 'foreign_token_review_fallback',
        'model': renderer.MODEL,
        'attempt': 1,
        'bubble_index': 1,
        'words': ['PLATES', 'todavía'],
    }]


def test_stray_english_survives_exhausted_mock_without_raising(monkeypatch):
    plan = _base_plan()
    outputs = iter(['今天有点 ticklish 呢。'])

    async def complete(_request, _timeout):
        return _model_response(next(outputs))

    monkeypatch.setattr(renderer, '_complete', complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {'interaction_mode': 'instant_messaging'},
        timeout_seconds=8,
    ))
    assert report['status'] == 'rendered'
    assert _sent_texts(raw) == ['今天有点 ticklish 呢。']


# ---------------------------------------------------------------------------
# 2. P13：确定性本地清洗（协议 JSON / 外层引号 / 括号修补 / 思考块 / 省略号）
# ---------------------------------------------------------------------------

def test_deterministic_strip_protocol_json_and_drop_empty_bubble():
    plan = _base_plan()
    leaked_receipt = json.dumps({
        'attachments': [{
            'type': 'sticker', 'status': 'staged', 'position': 'after_text',
            'name': '表情包 - 碧琪 - 得意笑',
        }]
    }, ensure_ascii=False)
    output = f'嘿嘿，看这张！\n\n{leaked_receipt}'
    composed, _ = renderer._with_model_text(
        plan, output, kind='speech', expected_count=None,
        ascii_action_suffixes=set(), verbatim=[],
    )
    assert [b['parts'][0]['text'] for b in composed['bubbles']] == ['嘿嘿，看这张！']

    # 行内混入协议 JSON 时仅剥离 JSON 保留自然台词
    inline_output = f'给你发过去了！ {leaked_receipt}'
    composed_inline, _ = renderer._with_model_text(
        plan, inline_output, kind='speech', expected_count=None,
        ascii_action_suffixes=set(), verbatim=[],
    )
    assert [b['parts'][0]['text'] for b in composed_inline['bubbles']] == ['给你发过去了！']


def test_second_attempt_leaked_protocol_json_stripped_without_deepseek_fallback(monkeypatch):
    plan = _base_plan()
    receipt = json.dumps({
        'attachments': [{'type': 'sticker', 'status': 'staged', 'position': 'after_text'}]
    }, ensure_ascii=False)
    calls = []

    async def complete(_request, _timeout):
        calls.append(1)
        return _model_response(f'嘿嘿，给你这张！\n\n{receipt}')

    monkeypatch.setattr(renderer, '_complete', complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {'delivery_attachments': [{'type': 'sticker', 'status': 'staged', 'position': 'after_text'}]},
        timeout_seconds=8,
    ))
    assert report['status'] == 'rendered'
    assert report['attempts'] == 2
    assert _sent_texts(raw) == ['嘿嘿，给你这张！']


def test_strip_redundant_outer_quotes_but_preserve_verbatim_and_nested_quotes():
    plan = _base_plan()
    composed, _ = renderer._with_model_text(
        plan,
        '“早安，今天天气真好。”\n\n（我把杯子放稳）“先喝口热茶吧。”\n\n"Good day."',
        kind='speech', expected_count=None, ascii_action_suffixes=set(), verbatim=[],
    )
    assert [b['parts'][0]['text'] for b in composed['bubbles']] == [
        '早安，今天天气真好。',
        '（我把杯子放稳）先喝口热茶吧。',
        'Good day.',
    ]

    # 含嵌套引号、成对对话切换引号或 verbatim 原文时保持原样
    verbatim_quote = '“原样保留的引文”'
    composed_keep, _ = renderer._with_model_text(
        plan,
        f'（合上记事本）“书上写着「已确认」，一共 42 份。”\n\n“早安，”我笑着说，“快进来。”\n\n{verbatim_quote}',
        kind='speech', expected_count=None, ascii_action_suffixes=set(), verbatim=[verbatim_quote],
    )
    assert [b['parts'][0]['text'] for b in composed_keep['bubbles']] == [
        '（合上记事本）“书上写着「已确认」，一共 42 份。”',
        '“早安，”我笑着说，“快进来。”',
        verbatim_quote,
    ]


def test_repair_thinking_blocks_unclosed_parens_and_cross_bubble_splits():
    plan = _base_plan()
    output = (
        '<think>先构思一下动作和语气</think>\n'
        '（我把围巾系好\n\n'
        '）外面风还挺大的。\n\n'
        '（我轻轻推开门\n\n'
        '探头看了一眼）你在里面吗？\n\n'
        '(我朝你招了招蹄子'
    )
    composed, _ = renderer._with_model_text(
        plan, output, kind='speech', expected_count=None,
        ascii_action_suffixes=set(), verbatim=[],
    )
    assert [b['parts'][0]['text'] for b in composed['bubbles']] == [
        '（我把围巾系好）',
        '外面风还挺大的。',
        '（我轻轻推开门）',
        '（探头看了一眼）你在里面吗？',
        '(我朝你招了招蹄子)',
    ]


def test_dedensify_excessive_ellipses_while_keeping_natural_pauses():
    plan = _base_plan()
    stutter = '那……那个……我……其实……有点……担心……你……刚才……是不是……太累了……要不……先……歇一会儿……吧……'
    composed, _ = renderer._with_model_text(
        plan, stutter, kind='speech', expected_count=None,
        ascii_action_suffixes=set(), verbatim=[],
    )
    cleaned = composed['bubbles'][0]['parts'][0]['text']
    assert len(renderer._ELLIPSIS_SPAN_RE.findall(cleaned)) <= 4
    assert '担心' in cleaned and '歇一会儿' in cleaned

    # 正常 3 处省略号不被破坏
    normal = '唔……我看看……好像在这里……'
    composed_normal, _ = renderer._with_model_text(
        plan, normal, kind='speech', expected_count=None,
        ascii_action_suffixes=set(), verbatim=[],
    )
    assert composed_normal['bubbles'][0]['parts'][0]['text'] == normal


# ---------------------------------------------------------------------------
# 3. 高危 Bug：thought_only 保留 forbidden + 小马手部解剖拦截 + Instant 规则补全
# ---------------------------------------------------------------------------

def test_thought_only_preserves_forbidden_in_director_note(monkeypatch):
    plan = _base_plan(
        forbidden={'literal': ['剧透词'], 'semantic': ['不能提前揭晓惊喜']},
    )
    captured = []

    async def complete(request, _timeout):
        captured.append(_extract_director_note(request))
        return _model_response('我心里还记着今天的小安排。\n\n真想早点看到你的表情。\n\n再耐心等一会儿就好。')

    monkeypatch.setattr(renderer, '_complete', complete)
    _, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {'description_shortcut_contract': '心理活动', 'description_kind': 'thought', 'character_profile': '名称：碧琪'},
        timeout_seconds=8,
    ))
    assert report['status'] == 'rendered'
    assert captured[0]['semantic_packet']['forbidden'] == {
        'literal': ['剧透词'],
        'semantic': ['不能提前揭晓惊喜'],
    }


def test_pony_hand_anatomy_guard_logs_notice_only_and_allows_user_fingers(monkeypatch):
    plan = _base_plan()
    calls = []
    notices = []

    async def complete(request, _timeout):
        calls.append(request)
        return _model_response('（我伸出手指轻轻点了点木桌）先看这份吧。')

    async def write(stage, data):
        if stage == 'GEMMA_RENDER_NOTICE':
            notices.append(data)

    monkeypatch.setattr(renderer, '_complete', complete)
    monkeypatch.setattr(renderer, 'write', write)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {
            'interaction_mode': 'virtual_roleplay',
            'character_profile': '名称：紫悦\n种族：天角兽小马',
            'current_user_batch': [{'role': 'user', 'content': '我们先看哪份？'}],
        },
        timeout_seconds=8,
    ))
    assert report['status'] == 'rendered'
    assert report['attempts'] == 1
    assert len(calls) == 1
    assert _sent_texts(raw) == ['（我伸出手指轻轻点了点木桌）先看这份吧。']
    assert notices == [{
        'kind': 'gemma_render_notice',
        'reason': 'pony_hand_anatomy',
        'model': renderer.MODEL,
        'attempt': 1,
    }]

    # 描写用户的手指不应误报也不写日志
    user_hand_env = json.dumps({
        'bubbles': [{'index': 1, 'type': 'text', 'purpose': 'answer_user',
                     'parts': [{'kind': 'speech', 'text': '（我用前蹄轻轻碰了碰你的手指）别紧张。'}]}],
        'bubble_count': 1,
    }, ensure_ascii=False)
    assert not renderer.pony_hand_anatomy_violation(
        user_hand_env,
        character_profile='名称：柔柔\n种族：飞马小马',
        verbatim=[],
        user_rows=[{'role': 'user', 'content': '我有点紧张'}],
    )
    notices.clear()
    calls.clear()

    async def complete_user_finger(request, _timeout):
        calls.append(request)
        return _model_response('（我用前蹄轻轻碰了碰你的手指）别紧张。')

    monkeypatch.setattr(renderer, '_complete', complete_user_finger)
    _, ok_report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {
            'interaction_mode': 'virtual_roleplay',
            'character_profile': '名称：柔柔\n种族：飞马小马',
            'current_user_batch': [{'role': 'user', 'content': '我有点紧张'}],
        },
        timeout_seconds=8,
    ))
    assert ok_report['status'] == 'rendered'
    assert ok_report['attempts'] == 1
    assert len(calls) == 1
    assert notices == []


def test_pony_hand_anatomy_catches_shouzho_shouli_shuangshou_even_when_user_mentions_human_hands():
    profile = '名称：玉琪派\n种族：陆马小马'
    user_rows = [{'role': 'user', 'content': '（伸出手递给你一杯温热的苹果汁）拿着暖暖身子吧。'}]
    for bad_text in (
        '（把手中的苹果汁杯放在木阶上）嗯哼……谢谢。',
        '（把杯子捧在手里暖了暖）嗯哼……好暖和。',
        '（双手捧住温热的杯壁）嗯哼……谢谢你。',
    ):
        env = json.dumps({
            'bubbles': [{'index': 1, 'type': 'text', 'purpose': 'answer_user',
                         'parts': [{'kind': 'speech', 'text': bad_text}]}],
            'bubble_count': 1,
        }, ensure_ascii=False)
        assert renderer.pony_hand_anatomy_violation(
            env,
            character_profile=profile,
            verbatim=[],
            user_rows=user_rows,
        ), bad_text

    # 即使人类用户提到自己的手，描写“你的手指”仍然合法
    ok_env = json.dumps({
        'bubbles': [{'index': 1, 'type': 'text', 'purpose': 'answer_user',
                     'parts': [{'kind': 'speech', 'text': '（前蹄不小心碰到你的手指）嗯哼……杯子好暖。'}]}],
        'bubble_count': 1,
    }, ensure_ascii=False)
    assert not renderer.pony_hand_anatomy_violation(
        ok_env,
        character_profile=profile,
        verbatim=[],
        user_rows=user_rows,
    )


def test_writer_prompts_cover_instant_contract_p01_p11_and_p12():
    # 即时通讯补齐关键规则
    assert 'state.relationship' in WriterPrompts.INSTANT_WRITING
    assert '未发生的事不写成已完成' in WriterPrompts.INSTANT_WRITING
    assert '角色自己的台词外禁止加引号' in WriterPrompts.INSTANT_WRITING
    assert '不主动加空泛安慰、总结或多余反问' in WriterPrompts.INSTANT_WRITING
    assert '不复述用户刚说过的前提' in WriterPrompts.INSTANT_WRITING
    # P01 去心理学剖析
    assert 'state.inner_stance' in WriterPrompts.INNER_STANCE_WRITING
    assert '心理学式的自我剖析' in WriterPrompts.INNER_STANCE_WRITING
    # P11 去模板微动作
    assert '整轮可直接输出纯台词' in WriterPrompts.ROLEPLAY_DIALOGUE_FORMAT
    assert '整轮都可以直接说纯台词' in WriterPrompts.ROLEPLAY_WRITING


# ---------------------------------------------------------------------------
# 4. P02：表达层角色档案脱敏隔离
# ---------------------------------------------------------------------------

def test_sanitize_profile_strips_psychology_and_meta_sections_but_keeps_core():
    full_profile = """```md
名称：柔柔
性格：温柔害羞，爱护小动物
## 外貌与日常习惯
淡黄色皮毛与粉色长鬃毛，常在小木屋照料动物。
## 语言风格
语速柔和，用词朴素自然。
## 内在矛盾与深层性格
第三人称心理剖析：角色存在回避冲突的深层心理防御机制。
### 隐藏特质
分析性子章节内容。
## 情绪安抚指南
当用户难过时执行共情三步法。
## 剧集与成长弧光
S1E07 展现了角色克服恐惧的弧光。
## 人际关系
与碧琪、紫悦、云宝是挚友。
```"""
    sanitized = renderer._sanitize_profile_for_expression(full_profile)
    assert '名称：柔柔' in sanitized
    assert '外貌与日常习惯' in sanitized
    assert '语言风格' in sanitized
    assert '人际关系' in sanitized
    assert '```md' not in sanitized
    assert '深层心理防御机制' not in sanitized
    assert '隐藏特质' not in sanitized
    assert '共情三步法' not in sanitized
    assert 'S1E07' not in sanitized

    # 简短档案原样返回
    short_profile = '名称：碧琪\n性格：开朗爱派对'
    assert renderer._sanitize_profile_for_expression(short_profile) == short_profile


def test_render_semantic_reply_uses_sanitized_profile_without_mutating_context(monkeypatch):
    plan = _base_plan()
    profile = '名称：紫悦\n## 性格\n爱读书\n## 内在矛盾\n心理分析内容不应进入表达式\n## 语言风格\n条理清晰'
    context = {'character_profile': profile, 'interaction_mode': 'instant_messaging'}
    before = deepcopy(context)
    seen_system = []

    async def complete(request, _timeout):
        seen_system.append(request['messages'][0]['content'])
        return _model_response('我已经帮你记下来啦。')

    monkeypatch.setattr(renderer, '_complete', complete)
    _, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False), context, timeout_seconds=8,
    ))
    assert report['status'] == 'rendered'
    assert context == before
    assert '条理清晰' in seen_system[0]
    assert '心理分析内容不应进入表达式' not in seen_system[0]


# ---------------------------------------------------------------------------
# 5. P11：采样参数 + 括号内高频重复动作检出与 director_note 注入
# ---------------------------------------------------------------------------

def test_overused_action_cues_detected_and_injected_into_director_note(monkeypatch):
    history = [
        {'role': 'user', 'content': '1'},
        {'role': 'assistant', 'content': '（我轻轻低头，垂下耳朵）好的。'},
        {'role': 'user', 'content': '2'},
        {'role': 'assistant', 'content': '（我轻轻叹了口气，垂下耳朵）嗯嗯。'},
        {'role': 'user', 'content': '3'},
        {'role': 'assistant', 'content': '（我轻轻点点头，垂下耳朵）明白啦。'},
    ]
    rep = build_reply_repetition_context(history)
    cues = {row['text']: row for row in rep.get('overused_action_cues', [])}
    assert '轻轻' in cues and cues['轻轻']['occurrences'] == 3
    assert '垂下耳朵' in cues and cues['垂下耳朵']['occurrences'] == 3

    # 无高频括号动作时不产出该可选字段
    clean_rep = build_reply_repetition_context([
        {'role': 'user', 'content': '你好'},
        {'role': 'assistant', 'content': '今天天气真不错。'},
    ])
    assert 'overused_action_cues' not in clean_rep

    # 注入到 Gemma <director_note> 且采样参数包含 min_p（repeat_penalty 默认不传）
    plan = _base_plan()
    captured_requests = []

    async def complete(request, _timeout):
        captured_requests.append(request)
        return _model_response('今天确实很适合出门走走。')

    monkeypatch.setattr(renderer, '_complete', complete)
    _, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {'interaction_mode': 'virtual_roleplay', 'reply_repetition_context': rep},
        timeout_seconds=8,
    ))
    assert report['status'] == 'rendered'
    req = captured_requests[0]
    assert 'repeat_penalty' not in req
    assert req['min_p'] == 0.05
    note = _extract_director_note(req)
    assert '轻轻' in note['avoid_recent_action_repetition']
    assert '垂下耳朵' in note['avoid_recent_action_repetition']
