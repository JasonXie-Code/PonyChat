import asyncio
import json
from types import SimpleNamespace

import pytest

from test_autonomous_prompt_skills import session, payload, normal, skills

modes = skills.interaction_modes

SCENE = {'revision': 2, 'fields': {
    'interaction_mode': {'value': 'instant_messaging'},
    'location': {'value': '图书馆的长桌旁'},
    'user_position': {'value': '用户坐在角色身边'},
}}


def test_world_manuals_are_lazy_exclusive_and_do_not_set_relationship():
    s = session()
    raw = payload(relationship_state={'relationship_stage': 'new_contact'}, current_scene={
        'fields': {'interaction_mode': {'value': 'virtual_roleplay'}}})
    p, system = s.transform(raw, normal.SYSTEM)
    assert modes.instant_messaging not in system and modes.virtual_roleplay not in system
    assert json.loads(p)['interaction_context']['previous_mode'] == 'virtual_roleplay'
    for name in modes.MODES:
        result = asyncio.run(s.load({'name': name}))
        assert result['instructions'] == s.skill_instructions(name)
        assert modes.CATALOG[name][1] in result['instructions']
        assert s.loaded.intersection(modes.MODES) == {name}
    p, _ = s.transform(raw, normal.SYSTEM)
    assert json.loads(p)['relationship_state'] == {'relationship_stage': 'new_contact'}


def test_realtime_context_defaults_on_and_disappears_in_virtual_roleplay():
    s = session()
    s.realtime_environment = '【当前环境】\n时间：上午 10:00\n位置：上海\n天气：晴，22°C'
    raw = payload(environment='角色资料', server_time='2026-09-29T02:00:00+00:00')

    initial, _ = s.transform(raw, normal.SYSTEM)
    assert json.loads(initial)['server_time'] == '2026-09-29T02:00:00+00:00'
    assert '天气：晴，22°C' in json.loads(initial)['environment']

    virtual = asyncio.run(s.load({'name': 'virtual_roleplay'}))
    assert 'realtime_context' not in virtual
    roleplay, _ = s.transform(raw, normal.SYSTEM)
    assert 'server_time' not in json.loads(roleplay)
    assert not any(x['skill'] == 'instant_messaging' for x in json.loads(roleplay).get('server_loaded_core_manuals', []))
    assert '天气：' not in roleplay and '时间：' not in roleplay

    instant = asyncio.run(s.load({'name': 'instant_messaging'}))
    assert instant['realtime_context']['environment'] == s.realtime_environment
    assert instant['realtime_context']['server_time']
    chat, _ = s.transform(raw, normal.SYSTEM)
    assert json.loads(chat)['server_time'] == '2026-09-29T02:00:00+00:00'
    assert '天气：晴，22°C' in json.loads(chat)['environment']


def test_default_mode_is_preloaded_and_selected_mode_survives_toolless_retry():
    s = session()
    async def skip(*args, **kwargs):
        return {'finish_reason': 'completed', 'final_response': 'draft'}
    result = asyncio.run(s.runner(skip)(payload(), {}, {}, system_prompt=normal.SYSTEM))
    assert 'mode_selection_required' not in result
    assert s.interaction_mode == 'instant_messaging'
    asyncio.run(s.load({'name': 'virtual_roleplay'}))
    result = asyncio.run(s.runner(skip)(payload(previous_attempt={'reply': 'draft'}), {}, {},
        system_prompt=normal.SYSTEM, max_tool_calls=0, force_no_tools=True))
    assert 'mode_selection_required' not in result


def test_world_selection_is_attached_to_scene_transaction_not_visible_reply():
    result = {'envelope': 'visible', 'input_message_ids': ['u1'], 'scene_patch': {'reset': False, 'changes': {}}}
    modes.attach_mode(result, 'virtual_roleplay')
    assert result['envelope'] == 'visible'
    assert result['scene_patch']['changes']['interaction_mode'] == {
        'value': 'virtual_roleplay', 'source_message_ids': ['$reply']}
    assert modes.previous_mode({'current_scene': {'fields': {
        'interaction_mode': {'value': 'not-a-mode'}}}}) == 'instant_messaging'


def test_default_mode_avoids_an_extra_repair_before_delivery():
    from test_autonomous_normal import model_result
    s = session()
    calls = []

    async def base(prompt, config, tools, **kwargs):
        calls.append(prompt)
        data = json.loads(prompt)
        assert data['interaction_context']['selected_this_turn'] == 'instant_messaging'
        assert any(x['skill'] == 'instant_messaging' for x in data['server_loaded_core_manuals'])
        await tools['read_character_reference'].callback({'query': '紫悦'})
        return model_result('忙完了呀。')

    result = asyncio.run(normal.run_autonomous_turn(
        messages=[{'role': 'user', 'content': '我刚下班', 'message_id': 'u1'}],
        character_profile='紫悦', environment='', model_config={}, harness_runner=s.runner(base)))
    assert len(calls) == 1
    assert result.get('output_format_repairs', 0) == 0
    assert '草稿' not in result['envelope']
    assert '忙完了呀' in result['envelope']


def test_scene_continuation_retries_draft_then_attaches_explicit_virtual_mode():
    from test_autonomous_normal import model_result
    s = session()
    s.full_reference_supplied = True
    calls = []

    async def base(prompt, config, tools, **kwargs):
        data = json.loads(prompt)
        calls.append(data)
        assert data['interaction_context']['previous_mode'] == 'instant_messaging'
        assert data['interaction_context']['selected_this_turn'] is None
        assert 'virtual_roleplay' in data['interaction_context']['selection_required']
        assert 'load_chat_skill' in data['required_tools_before_reply']
        if len(calls) == 1:
            return model_result('这条草稿还没有确认模式。')
        assert '本轮对话模式尚未确认' in data['completion_feedback']
        assert kwargs['max_tool_calls'] != 0
        await tools['load_chat_skill'].callback({'name': 'virtual_roleplay'})
        return model_result('好，我把书翻到下一页。')

    result = asyncio.run(normal.run_autonomous_turn(
        messages=[{'role': 'assistant', 'content': '你在长桌边坐下吧。', 'message_id': 'a1'},
                  {'role': 'user', 'content': '（我把书推到你面前）我们接着看。', 'message_id': 'u1'}],
        character_profile='青竹', environment='', scene_state=SCENE,
        model_config={}, harness_runner=s.runner(base)))
    modes.attach_mode(result, s.interaction_mode)
    assert len(calls) == 2
    assert result['output_format_repairs'] == 1
    assert '草稿' not in result['envelope']
    assert result['scene_patch']['changes']['interaction_mode']['value'] == 'virtual_roleplay'


def test_agent_can_explicitly_keep_instant_mode_when_parentheses_are_a_remark():
    s = session()
    raw = payload('（我还在上班）刚才是引用书里的那句话。', current_scene=SCENE)

    async def base(prompt, config, tools, **kwargs):
        assert 'selection_required' in json.loads(prompt)['interaction_context']
        await tools['load_chat_skill'].callback({'name': 'instant_messaging'})
        return {'finish_reason': 'completed'}

    result = asyncio.run(s.runner(base)(raw, {}, {}, system_prompt=normal.SYSTEM))
    assert 'mode_selection_required' not in result
    current, _ = s.transform(raw, normal.SYSTEM)
    assert json.loads(current)['interaction_context']['selected_this_turn'] == 'instant_messaging'
    next_input, _ = s.transform(payload('（我坐到你旁边）继续吧。', current_scene=SCENE), normal.SYSTEM)
    assert 'selection_required' in json.loads(next_input)['interaction_context']


def test_supplemental_scene_action_requires_recheck_against_original_scene():
    s = session()

    async def prepare(rows):
        return [{'type': 'text', 'text': json.dumps({'latest_user_message': rows[-1]})}]

    channel = SimpleNamespace(prepare_input=prepare)

    async def base(prompt, config, tools, **kwargs):
        assert 'selection_required' not in json.loads(prompt)['interaction_context']
        await tools['load_chat_skill'].callback({'name': 'instant_messaging'})
        blocks = await channel.prepare_input([{'role': 'user', 'message_id': 'u2',
                                              'content': '（我坐到你旁边）接着读吧。'}])
        assert 'selection_required' in json.loads(blocks[0]['text'])['interaction_context']
        return {'finish_reason': 'completed'}

    result = asyncio.run(s.runner(base)(payload('继续吧。', current_scene=SCENE), {}, {},
                                        system_prompt=normal.SYSTEM, input_channel=channel))
    assert result['mode_selection_required'] is True


@pytest.mark.parametrize(('message', 'scene', 'constraints'), [
    ('我现在回到现实聊天了。', SCENE, {}),
    ('这句话怎么翻译：“（我把书推给你）”？', SCENE, {}),
    ('（我把书推给你）', {'fields': {'location': {'value': '图书馆'}}}, {}),
    ('（我把书推给你）', SCENE, {'system_instruction': {'kind': 'thought'}}),
])
def test_scene_recheck_leaves_unrelated_turns_on_normal_mode_path(message, scene, constraints):
    prompt, _ = session().transform(payload(message, current_scene=scene, reply_constraints=constraints), normal.SYSTEM)
    assert json.loads(prompt)['interaction_context'] == {
        'previous_mode': 'instant_messaging', 'selected_this_turn': 'instant_messaging'}


def test_virtual_memory_tool_is_scoped_and_real_memory_is_unchanged():
    seen = []
    async def memory(args):
        seen.append(args)
        return {'saved': True}
    tool = skills.HarnessTool(memory, 'memory', {'type': 'object'})
    s = session()
    value = {'kind': 'fact', 'content': '用户住在城堡', 'category': 'episode'}
    async def base(prompt, config, tools, **kwargs):
        await tools['load_chat_skill'].callback({'name': 'virtual_roleplay'})
        await tools['stage_memory'].callback(value)
        await tools['load_chat_skill'].callback({'name': 'instant_messaging'})
        await tools['stage_memory'].callback(value)
        return {'finish_reason': 'completed'}
    asyncio.run(s.runner(base)(payload(), {}, {'stage_memory': tool}, system_prompt=normal.SYSTEM))
    assert seen[0]['kind'] == 'current_scene'
    assert seen[0]['category'] == 'current_scene'
    assert seen[0]['content'] == value['content']
    assert seen[1] == value and value['kind'] == 'fact'
