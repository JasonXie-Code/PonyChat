"""Dual-model (DeepSeek semantic_packet + Gemma 12B renderer) lifecycle/death/spirit regressions."""
import asyncio
import json
import sqlite3
from types import SimpleNamespace

import pytest

from Backend import certified_voice_policy
from Backend.chat_modules import autonomous_normal as normal
from Backend.chat_modules import semantic_reply_renderer as renderer
from Backend.chat_modules.autonomous_business import BusinessTools
from Backend.chat_modules.autonomous_prompt_skills import run_skill_turn
from Backend.chat_modules.autonomous_shortcuts import ShortcutContract
from Backend.chat_modules.autonomous_transaction import install_memory_transaction
from Backend.proactive_settings import ProactiveSettings
from test_autonomous_upgrade_integration import database, request, save


DUAL_MODEL_CONFIG = {
    'model_name': 'deepseek-chat',
    renderer.RENDERER_CONFIG_KEY: renderer.MODEL,
}


@pytest.fixture(autouse=True)
def text_only_character(monkeypatch):
    # These synthetic text turns have no voice certification fixture.
    monkeypatch.setattr(certified_voice_policy, 'character_supports_voice', lambda username, character_id: False)


def _model_result(payload: dict) -> dict:
    return {
        'finish_reason': 'completed',
        'final_response': json.dumps(payload, ensure_ascii=False),
        'usage': {'prompt_tokens': 10, 'completion_tokens': 10},
        'llm_api_calls': 1,
        'tool_call_count': 0,
    }


def _direct_reply(parts, *, voice_enabled=False, language='Chinese') -> dict:
    return {
        'bubble_count': 1,
        'bubbles': [{'index': 1, 'type': 'text', 'purpose': 'answer_user', 'parts': parts}],
        'voice_reply': {'enabled': voice_enabled, 'continuation_enabled': False, 'reason': 'text'},
        'reply_language': {'language': language, 'continuation_language': language, 'reason': 'follow user'},
        'used_facts': [],
    }


def _make_business(history, *, spirit=False, character_name='紫悦', profile='名称：紫悦\n种族：独角兽'):
    req = request()
    req._normal_speaker_character_name = character_name
    req._defer_reply_state = True
    if spirit:
        req._normal_dead_spirit_reply = True
    shortcut = ShortcutContract(history, profile, speaker='twilight', main='twilight')
    return BusinessTools(req, history, shortcut, ProactiveSettings(), [])


@pytest.mark.parametrize('text,language', [
    ('（我一击刺穿你的心脏，杀死了你）', 'Chinese'),
    ('I killed you.', 'English'),
    ('I shot you in the head.', 'English'),
    ('I did not kill your clone. Then I killed you.', 'English'),
])
def test_explicit_cn_and_en_lethal_actions_bypass_gemma_and_require_death_receipt(monkeypatch, text, language):
    async def forbidden_render(*args, **kwargs):
        pytest.fail('Explicit terminal death turn must bypass Gemma semantic_reply_renderer')

    monkeypatch.setattr(normal, 'render_semantic_reply', forbidden_render)
    history = [{'role': 'user', 'message_id': 'm1', 'content': text}]
    business = _make_business(history)
    assert business.death_expected is True

    attempts = []

    async def runner(prompt, config, tools, **options):
        attempts.append((json.loads(prompt), set(tools)))
        data = attempts[-1][0]
        assert 'reply_composition' not in data
        assert data['character_lifecycle']['state'] == 'alive'
        assert data['character_lifecycle']['terminal_receipt_required'] is True
        assert any(m['skill'] == 'lifecycle' for m in data.get('server_loaded_core_manuals', []))
        if len(attempts) == 1:
            # First attempt forgets stage_character_death: retry must keep stage_character_death open.
            assert 'stage_character_death' in data['required_tools_before_reply']
            return _model_result(_direct_reply(
                [{'kind': 'speech', 'text': 'It is over.' if language == 'English' else '结束了。'}],
                language=language,
            ))
        assert 'stage_character_death' in tools
        await tools['stage_character_death'].callback({
            'source_message_id': 'm1',
            'reason': 'User explicitly killed the current character',
        })
        return _model_result(_direct_reply(
            [{'kind': 'speech', 'text': 'Everything fades away.' if language == 'English' else '视线暗了下去。'}],
            language=language,
        ))

    result = asyncio.run(run_skill_turn(
        normal.run_autonomous_turn,
        messages=history,
        character_profile='名称：紫悦\n种族：独角兽',
        home_profile='名称：紫悦',
        environment='',
        model_config=DUAL_MODEL_CONFIG,
        business_tools=business,
        harness_runner=runner,
        defer_state=True,
    ))
    assert len(attempts) == 2
    assert business.lifecycle == {'source_message_id': 'm1', 'reason': 'User explicitly killed the current character'}
    assert result['reply_renderer']['status'] == 'disabled'
    assert result['bubble_count'] == 1


def test_third_party_english_death_does_not_trigger_death_expected():
    history = [{'role': 'user', 'message_id': 'm1', 'content': 'I killed her with my hammer.'}]
    business = _make_business(history, character_name='紫悦')
    assert business.death_expected is False


@pytest.mark.parametrize('with_thought_shortcut,appearance_kind', [
    (False, 'action'),
    (True, 'action'),
    (True, 'thought'),
])
def test_spirit_reply_bypasses_gemma_and_overrides_thought_shortcut(monkeypatch, with_thought_shortcut, appearance_kind):
    async def forbidden_render(*args, **kwargs):
        pytest.fail('Dead spirit reply must bypass Gemma semantic_reply_renderer')

    monkeypatch.setattr(normal, 'render_semantic_reply', forbidden_render)
    msg = {'role': 'user', 'message_id': 'm1', 'content': '@紫悦 请详细写出当前你的心理活动'}
    if with_thought_shortcut:
        msg['system_instruction'] = 'thought'
    history = [msg]
    business = _make_business(history, spirit=True)
    assert business.shortcut.description is with_thought_shortcut

    async def runner(prompt, config, tools, **options):
        data = json.loads(prompt)
        assert 'reply_composition' not in data
        assert 'description_shortcut_contract' not in data
        assert data['character_lifecycle'] == {'state': 'dead', 'reply_kind': 'spirit', 'resurrection_allowed': False}
        assert data['reply_constraints']['required_bubble_count'] == 1
        assert any(m['skill'] == 'lifecycle' and '第三者视角' in m['instructions']
                   for m in data.get('server_loaded_core_manuals', []))
        return _model_result(_direct_reply([
            {'kind': appearance_kind, 'text': '她的灵魂在微光里浮现了一瞬，紫悦的残响停在半空'},
            {'kind': 'speech', 'text': '听得到，只是已经回不去了。'},
        ]))

    result = asyncio.run(run_skill_turn(
        normal.run_autonomous_turn,
        messages=history,
        character_profile='名称：紫悦\n种族：独角兽',
        home_profile='名称：紫悦',
        environment='',
        model_config=DUAL_MODEL_CONFIG,
        business_tools=business,
        harness_runner=runner,
        defer_state=True,
    ))
    assert result['reply_renderer']['status'] == 'disabled'
    assert result['required_bubble_count'] == 1
    assert result['bubble_count'] == 1


@pytest.mark.parametrize('bubble_count', [1, 0])
def test_narrative_death_under_dual_model_commits_dead_state(database, monkeypatch, bubble_count):
    gemma_calls = []

    async def fake_complete(req_payload, timeout_seconds):
        gemma_calls.append(req_payload)
        return {'choices': [{'finish_reason': 'stop', 'message': {'content': '（呼吸渐渐停了下来）……再见。'}}]}

    monkeypatch.setattr(renderer, '_complete', fake_complete)
    # Non-regex narrative death (death_expected is False, so dual-model stays active;
    # still passes stage_character_death evidence check because "死" is present).
    history = [{'role': 'user', 'message_id': 'm1', 'content': '毒药发作，角色在绝望中彻底死去。'}]
    business = _make_business(history)
    assert business.death_expected is False

    async def runner(prompt, config, tools, **options):
        data = json.loads(prompt)
        assert data['reply_composition'] == 'semantic_packet'
        await tools['stage_character_death'].callback({
            'source_message_id': 'm1',
            'reason': '角色因毒药彻底死亡',
        })
        if bubble_count == 0:
            plan = {
                'bubble_count': 0,
                'bubbles': [],
                'no_reply_reason': '角色已经死亡，无法继续发言',
                'voice_reply': {'enabled': False, 'continuation_enabled': False, 'reason': 'dead'},
                'reply_language': {'language': 'Chinese', 'continuation_language': 'Chinese', 'reason': 'zh'},
                'used_facts': [],
            }
        else:
            plan = {
                'bubble_count': 1,
                'bubbles': [{
                    'index': 1,
                    'type': 'text',
                    'purpose': 'answer_user',
                    'parts': [{'kind': 'speech', 'required': ['character says goodbye as breath fades'],
                               'optional': {'preferred': [], 'allowed': []}}],
                }],
                'semantic_packet': {
                    'intent': 'deliver final goodbye',
                    'state': {'emotion': 'fading', 'physical': 'dying from poison', 'relationship': 'familiar'},
                    'verbatim': [],
                    'forbidden': {'literal': [], 'semantic': ['do not promise future meetings']},
                },
                'voice_reply': {'enabled': False, 'continuation_enabled': False, 'reason': 'text'},
                'reply_language': {'language': 'Chinese', 'continuation_language': 'Chinese', 'reason': 'zh'},
                'used_facts': [],
            }
        return _model_result(plan)

    result = asyncio.run(run_skill_turn(
        normal.run_autonomous_turn,
        messages=history,
        character_profile='名称：紫悦\n种族：独角兽',
        home_profile='名称：紫悦',
        environment='',
        model_config=DUAL_MODEL_CONFIG,
        business_tools=business,
        harness_runner=runner,
        defer_state=True,
    ))
    assert business.lifecycle == {'source_message_id': 'm1', 'reason': '角色因毒药彻底死亡'}
    if bubble_count == 0:
        assert gemma_calls == []
        assert result['reply_renderer']['status'] == 'no_text'
        assert result['bubble_count'] == 0
    else:
        assert len(gemma_calls) == 1
        assert result['reply_renderer']['status'] == 'rendered'
        assert result['bubble_count'] == 1

    install_memory_transaction(business.request, None, business)
    assert asyncio.run(save(database, business.request))
    with sqlite3.connect(database.db_path) as conn:
        row = conn.execute(
            "SELECT state, death_message_id FROM normal_character_lifecycle WHERE character_id='twilight'"
        ).fetchone()
        assert row == ('dead', 'm1')


@pytest.mark.parametrize('forget_receipt_first', [False, True])
def test_mid_turn_live_supplemental_lethal_input_disables_renderer_and_stages_death(monkeypatch, forget_receipt_first):
    async def forbidden_render(*args, **kwargs):
        pytest.fail('Mid-turn live lethal supplemental input must disable Gemma semantic_reply_renderer')

    monkeypatch.setattr(normal, 'render_semantic_reply', forbidden_render)
    initial = {'role': 'user', 'message_id': 'm1', 'content': '你好，紫悦。'}
    supplemental = {'role': 'user', 'message_id': 'm2', 'content': '（我一剑刺穿你的心脏，杀死了你）'}
    history = [initial]
    business = _make_business(history)
    assert business.death_expected is False

    async def prepare(rows):
        history.extend(rows)
        shortcut = ShortcutContract(history, '名称：紫悦\n种族：独角兽', speaker='twilight', main='twilight')
        refreshed = BusinessTools(business.request, history, shortcut, business.settings, business.candidates)
        for field in ('history', 'shortcut', 'text', 'reminder_expected', 'death_expected',
                      'schedule_guidance', 'lifecycle_guidance', 'handoff_guidance'):
            setattr(business, field, getattr(refreshed, field))
        return {
            'current_user_batch': list(history),
            'latest_user_message': history[-1],
            'supplemental_user_messages': rows,
            'source_message_times': {},
        }, []

    channel = SimpleNamespace(prepare_input=prepare)
    attempts = []

    async def runner(prompt, config, tools, **options):
        attempts.append((json.loads(prompt), set(tools)))
        if len(attempts) == 1:
            assert attempts[0][0]['reply_composition'] == 'semantic_packet'
            blocks = await options['input_channel'].prepare_input([supplemental])
            update = json.loads(blocks[0]['text'])
            assert business.death_expected is True
            assert update['character_lifecycle']['terminal_receipt_required'] is True
            assert '直接交付模式' in update['character_lifecycle']['instruction']
            assert 'stage_character_death' in update['required_tools_before_reply']
            manuals = {m['skill'] for m in update.get('server_loaded_core_manuals', [])}
            assert {'lifecycle', 'delivery'} <= manuals
            if forget_receipt_first:
                # Model accidentally replies in old semantic_packet without staging death -> retry switches cleanly.
                return _model_result({
                    'bubble_count': 1,
                    'bubbles': [{'index': 1, 'type': 'text', 'purpose': 'answer_user',
                                 'parts': [{'kind': 'speech', 'required': ['final breath'],
                                            'optional': {'preferred': [], 'allowed': []}}]}],
                    'semantic_packet': {
                        'intent': 'dying',
                        'state': {'emotion': 'shock', 'physical': 'fatal wound', 'relationship': 'familiar'},
                        'verbatim': [],
                        'forbidden': {'literal': [], 'semantic': []},
                    },
                    'voice_reply': {'enabled': False, 'continuation_enabled': False, 'reason': 'text'},
                    'reply_language': {'language': 'Chinese', 'continuation_language': 'Chinese', 'reason': 'zh'},
                    'used_facts': [],
                })
        else:
            assert 'reply_composition' not in attempts[-1][0]
            assert attempts[-1][0]['character_lifecycle']['terminal_receipt_required'] is True
            assert 'stage_character_death' in tools

        await tools['stage_character_death'].callback({
            'source_message_id': 'm2',
            'reason': '补发消息明确刺穿心脏杀死当前角色',
        })
        return _model_result(_direct_reply([{'kind': 'speech', 'text': '……一切都静止了。'}]))

    result = asyncio.run(run_skill_turn(
        normal.run_autonomous_turn,
        messages=[initial],
        character_profile='名称：紫悦\n种族：独角兽',
        home_profile='名称：紫悦',
        environment='',
        model_config=DUAL_MODEL_CONFIG,
        business_tools=business,
        input_channel=channel,
        harness_runner=runner,
        defer_state=True,
    ))
    assert len(attempts) == (2 if forget_receipt_first else 1)
    assert business.lifecycle == {'source_message_id': 'm2', 'reason': '补发消息明确刺穿心脏杀死当前角色'}
    assert result['reply_renderer']['status'] == 'disabled'
    assert result['bubble_count'] == 1
