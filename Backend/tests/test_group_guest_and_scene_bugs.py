"""Regression tests reproducing all 3 diagnosed group-chat, verbatim/thought, and scene-transition bugs."""
from __future__ import annotations

import asyncio
import json
import sqlite3
from types import SimpleNamespace

import pytest

from Backend.agent_memory import jobs
from Backend.agent_memory.participants import group_scene_rows
from Backend.agent_memory.store import AgentMemoryStore
from Backend.chat_modules import (
    AgentPlanPrompts,
    autonomous_normal as normal,
    autonomous_scene_state as scene_state,
    autonomous_service as service_mod,
    post_reply_state as pr_queue,
    post_reply_state_worker as pr_worker,
    scene_location,
    semantic_reply_renderer as renderer,
)
from Backend.chat_modules.autonomous_transaction import install_memory_transaction
from Backend.db.conversations_dao import ConversationsDAO
from Backend.utils import ChatMessage, ChatRequest
from test_autonomous_upgrade_integration import database


def _val(text, ref='m1'):
    return {'value': text, 'source_message_ids': [ref]}


def _seed_scene(db_path, *, username='alice', character_id='twilight', conversation_id='c1', changes):
    jobs.configure(db_path, username, character_id, True)
    store = AgentMemoryStore(db_path, username=username, character_id=character_id,
                             conversation_id=conversation_id, allowed_sources=['m1'])
    snapshot = scene_state.load_scene(store)
    patch = scene_state.validate_patch({'reset': False, 'changes': changes}, {'m1'})
    with sqlite3.connect(db_path) as conn:
        conn.row_factory = sqlite3.Row
        scene_state.commit_scene(conn, store, snapshot, patch, ())
    return scene_state.load_scene(store)


def _extract_director_note(req: dict) -> dict:
    content = req['messages'][-1]['content']
    marker = '<director_note>\n'
    start = content.index(marker) + len(marker)
    end = content.index('\n</director_note>', start)
    return json.loads(content[start:end])


def _semantic_plan(*, verbatim=None, physical_scene=None, part_kind='speech', required=None):
    packet = {
        'intent': 'respond naturally to user',
        'state': {'emotion': 'calm', 'physical': 'relaxed', 'relationship': 'close'},
        'verbatim': verbatim if verbatim is not None else [],
        'forbidden': {'literal': [], 'semantic': []},
    }
    if physical_scene is not None:
        packet['physical_scene'] = physical_scene
    return {
        'bubble_count': 1,
        'bubbles': [{
            'index': 1, 'type': 'text', 'purpose': 'answer_user',
            'parts': [{
                'kind': part_kind,
                'required': required if required is not None else ['reply directly'],
                'optional': {'preferred': [], 'allowed': []},
            }],
        }],
        'semantic_packet': packet,
        'voice_reply': {'enabled': False, 'continuation_enabled': False, 'reason': 'text'},
        'reply_language': {'language': 'Chinese', 'continuation_language': 'Chinese', 'reason': 'user'},
        'used_facts': [],
        'followup_decision': {'enabled': False, 'reason': 'wait'},
    }


# ---------------------------------------------------------------------------
# Bug 1: Guest Speaker in Temporary Group Chat (@穗龙 in 紫悦's room)
# ---------------------------------------------------------------------------

def test_bug1_group_scene_rows_filters_other_private_thoughts_and_keeps_12_non_thought_rounds():
    rows = []
    # Build 14 non-thought rounds where each assistant reply has 3-4 bubbles,
    # plus 2 private Twilight thought rounds embedded in the middle.
    for idx in range(1, 15):
        rows.append({'role': 'user', 'message_id': f'u{idx}', 'content': f'用户第{idx}回合'})
        for b in range(1, 5):
            rows.append({'role': 'assistant', 'message_id': f'a{idx}_{b}',
                         'content': f'紫悦第{idx}回合气泡{b}'})
        if idx in (6, 10):
            # Private thought description turn by Twilight (must be excluded and must NOT eat round slots).
            rows.append({'role': 'user', 'message_id': f'th_u_{idx}', 'content': '描写心理活动',
                         'system_instruction': 'thought'})
            for tb in range(1, 4):
                rows.append({'role': 'assistant', 'message_id': f'th_a_{idx}_{tb}',
                             'content': f'（紫悦私密内心{idx}-{tb}）'})
    # Spike's own prior thought turn (retained for Spike; counts as 1 of his visible rounds).
    rows.append({'role': 'user', 'message_id': 'sp_th_u', 'content': '描写心理活动', 'system_instruction': 'thought'})
    rows.append({'role': 'assistant', 'message_id': 'sp_th_a1', 'speaker_character_id': 'spike',
                 'speaker_name': '穗龙', 'content': '（穗龙自己的内心活动）'})
    # Current unreplied guest turn.
    rows.append({'role': 'user', 'message_id': 'u_at', 'content': '@穗龙 你怎么看？'})

    visible = group_scene_rows(rows, main_character_id='twilight', speaker_character_id='spike')
    ids = {r['message_id'] for r in visible}

    # 1. Twilight's private thought triggers and monologue bubbles are completely excluded.
    for idx in (6, 10):
        assert f'th_u_{idx}' not in ids
        for tb in range(1, 4):
            assert f'th_a_{idx}_{tb}' not in ids

    # 2. Exactly 12 completed non-thought rounds precede u_at:
    #    u4..u14 (11 rounds, each with 4 assistant bubbles!) + sp_th (1 round) = 12 rounds + u_at.
    #    u1, u2, u3 are outside the 12-round window.
    for old_idx in (1, 2, 3):
        assert f'u{old_idx}' not in ids
    for kept_idx in range(4, 15):
        assert f'u{kept_idx}' in ids
        for b in range(1, 5):
            assert f'a{kept_idx}_{b}' in ids
    assert 'sp_th_a1' in ids
    assert 'u_at' in ids
    # Multi-bubble assistant replies did NOT consume extra round slots (total rows >> 12).
    assert len(visible) == 11 * 5 + 2 + 1

    # 3. Trailing active thought instruction for the current guest turn is preserved.
    trailing = [*rows, {'role': 'user', 'message_id': 'cur_th', 'content': '描写心理活动', 'system_instruction': 'thought'}]
    visible_trailing = group_scene_rows(trailing, main_character_id='twilight', speaker_character_id='spike')
    assert visible_trailing[-1]['message_id'] == 'cur_th'


def test_bug1_guest_inherits_room_owner_scene_and_backfills_speaker_names(database, monkeypatch):
    from Backend.chat_modules import harness_runtime, normal_speaker

    with sqlite3.connect(database.db_path) as conn:
        conn.execute("INSERT INTO characters(id,user_id,name,data) VALUES('spike',1,'穗龙',?)",
                     (json.dumps({'name': '穗龙', 'profileIntro': '紫悦的小龙助手'}),))
        conn.execute("UPDATE characters SET name='紫悦', data=? WHERE id='twilight'",
                     (json.dumps({'name': '紫悦', 'profileIntro': '友谊公主独角兽'}),))
        # Main-character assistant row stored without speaker_character_id / speaker_name.
        conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content,timestamp,sequence_number) "
                     "VALUES('a_main','a_main','c1','assistant','我把古籍摊在书桌上了。',1500,2)")
        conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content,timestamp,sequence_number,system_instruction) "
                     "VALUES('th_u','th_u','c1','user','描写心理活动',1600,3,'thought')")
        conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content,timestamp,sequence_number) "
                     "VALUES('th_a','th_a','c1','assistant','（紫悦暗自担心实验失败）',1700,4)")

    # Seed Twilight's active virtual_roleplay scene card (Spike has NO scene card).
    _seed_scene(database.db_path, character_id='twilight', changes={
        'location': _val('友谊城堡 · 图书馆'),
        'scene_time': _val('傍晚'),
        'user_position': _val('站在书桌旁'),
        'character_position': _val('坐在书桌前翻书'),
        'contact': _val('无接触'),
        'surroundings': _val('桌上摊着几本古籍'),
        'interaction_mode': _val('virtual_roleplay'),
    })

    captured = {}

    async def fake_runner(prompt, config, tools, **kwargs):
        task = json.loads(prompt)
        captured['task'] = task
        return {
            'finish_reason': 'completed',
            'final_response': json.dumps({
                'bubble_count': 1,
                'bubbles': [{'index': 1, 'type': 'text', 'purpose': 'answer_user',
                             'parts': [{'kind': 'speech', 'text': '我来帮你们拿羽毛笔！'}]}],
                'voice_reply': {'enabled': False, 'continuation_enabled': False, 'reason': 'text'},
                'reply_language': {'language': 'Chinese', 'continuation_language': 'Chinese', 'reason': 'user'},
                'used_facts': [],
                'followup_decision': {'enabled': False, 'reason': 'wait'},
            }, ensure_ascii=False),
            'llm_api_calls': 1,
        }

    monkeypatch.setattr(harness_runtime, 'run_harness_turn', fake_runner)
    monkeypatch.setenv('PONYCHAT_DEFER_REPLY_STATE', '1')

    req = ChatRequest(
        username='alice', character_id='twilight', conversation_id='c1', mode='normal',
        reply_character_id='spike', memory_enabled=True,
        messages=[ChatMessage(role='user', content='@穗龙 帮忙递一下羽毛笔', message_id='u_spike', timestamp=2000)],
    )
    req._normal_speaker_character_id = 'spike'
    req._normal_speaker_character_name = '穗龙'
    req._normal_main_character_name = '紫悦'
    req._normal_speaker_is_guest = True
    req._agent_log_params = {}
    monkeypatch.setattr(normal_speaker, 'ensure_guest_private_context',
                        lambda _r: asyncio.sleep(0, result={'messages': []}))

    asyncio.run(service_mod.prepare_autonomous_request(
        req, {'model_name': 'synthetic'},
        profile='名称：穗龙\n简介：小龙助手',
        environment='room',
        realtime_environment='当前真实时间：凌晨2点',
        image_urls=[],
    ))

    task = captured['task']
    # 1. Guest inherits Twilight's live virtual_roleplay scene card (not empty revision 0 / IM mode / 2 AM clock).
    assert task['current_scene']['revision'] == 1
    assert task['current_scene']['fields']['location']['value'] == '友谊城堡 · 图书馆'
    assert task['current_scene']['fields']['interaction_mode']['value'] == 'virtual_roleplay'
    assert task['interaction_context']['previous_mode'] == 'virtual_roleplay'
    assert '凌晨2点' not in task['environment']

    # 2. Main-character assistant row has speaker_character_id & speaker_name backfilled for DeepSeek.
    main_rows = [r for r in task['recent_raw_messages'] if r.get('message_id') == 'a_main']
    assert len(main_rows) == 1
    assert main_rows[0]['speaker_character_id'] == 'twilight'
    assert main_rows[0]['speaker_name'] == '紫悦'

    # 3. Twilight's private thought turn is excluded.
    assert not any(r.get('message_id') in {'th_u', 'th_a'} for r in task['recent_raw_messages'])

    # 4. Post-reply payload targets room owner's scene card.
    assert req._post_reply_state_payload['scene_character_id'] == 'twilight'


def test_bug1_guest_post_reply_updates_room_owner_scene_and_keeps_guest_memory(database):
    with sqlite3.connect(database.db_path) as conn:
        conn.execute("INSERT INTO characters(id,user_id,name) VALUES('spike',1,'穗龙')")
        conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content,timestamp,sequence_number) "
                     "VALUES('u_sp','u_sp','c1','user','@穗龙 帮忙递一下羽毛笔',2000,2)")
        conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content,timestamp,sequence_number,speaker_character_id) "
                     "VALUES('a_sp','a_sp','c1','assistant','给你羽毛笔！',2500,3,'spike')")

    _seed_scene(database.db_path, character_id='twilight', changes={
        'location': _val('友谊城堡 · 图书馆'),
        'scene_time': _val('傍晚'),
        'user_position': _val('站在书桌旁'),
        'character_position': _val('坐在书桌前'),
        'contact': _val('无接触'),
        'surroundings': _val('桌上摊着古籍'),
        'interaction_mode': _val('virtual_roleplay'),
    })
    jobs.configure(database.db_path, 'alice', 'spike', True)
    from Backend.agent_memory.participants import grant_turn
    grant_turn(database.db_path, username='alice', main_character_id='twilight',
               speaker_character_id='spike', conversation_id='c1', message_ids=['m1', 'u_sp', 'a_sp'])

    spike_store = AgentMemoryStore(database.db_path, username='alice', character_id='spike',
                                   conversation_id='c1', allowed_sources=['m1', 'u_sp', 'a_sp'])
    req = SimpleNamespace(
        username='alice', character_id='twilight', conversation_id='c1',
        _autonomous_pending_reply_message_ids=('a_sp',),
        _post_reply_state_payload={
            'messages': [{'role': 'user', 'message_id': 'u_sp', 'content': '@穗龙 帮忙递一下羽毛笔'}],
            'profile': '名称：穗龙',
            'interaction_mode': 'virtual_roleplay',
            'scene_character_id': 'twilight',
            'required_memory_ids': [],
        },
    )
    with pr_queue.connect(database.db_path) as conn:
        pr_queue.enqueue_on_connection(conn, req, spike_store)
    pr_queue.activate(database.db_path, req._post_reply_job_id)
    job = pr_queue.pending(database.db_path)[0]

    seen_snapshots = []

    async def fake_state_runner(prompt, *args, **kwargs):
        data = json.loads(prompt)
        seen_snapshots.append(data['current_scene'])
        return {
            'finish_reason': 'completed',
            'final_response': json.dumps({
                'scene_patch': {
                    'reset': False,
                    'changes': {'surroundings': {'value': '桌上多了羽毛笔和古籍', 'source_message_ids': ['a_sp']}},
                },
                'memories': [{
                    'content': '我在紫悦的图书馆里帮用户递了羽毛笔',
                    'source_message_ids': ['u_sp', 'a_sp'],
                    'category': 'episode',
                    'importance': 8,
                    'occurred_at': None,
                }],
                'followup_decision': {'enabled': False, 'reason': '已回复完'},
            }, ensure_ascii=False),
        }

    asyncio.run(pr_worker.process(database.db_path, job, harness_runner=fake_state_runner, model_config={}))

    # Worker saw Twilight's live scene card, updated Twilight's card, left Spike with NO forked scene card,
    # and saved the memory under Spike.
    assert seen_snapshots[0]['revision'] == 1
    assert seen_snapshots[0]['fields']['location']['value'] == '友谊城堡 · 图书馆'

    twilight_scene = scene_state.load_scene(AgentMemoryStore(
        database.db_path, username='alice', character_id='twilight', conversation_id='c1'))
    spike_scene = scene_state.load_scene(AgentMemoryStore(
        database.db_path, username='alice', character_id='spike', conversation_id='c1'))
    assert twilight_scene['revision'] == 2
    assert twilight_scene['fields']['surroundings']['value'] == '桌上多了羽毛笔和古籍'
    assert spike_scene == {'revision': 0, 'fields': {}}

    spike_memories = AgentMemoryStore(database.db_path, username='alice', character_id='spike',
                                      conversation_id='c1').list(kind='fact')
    twilight_memories = AgentMemoryStore(database.db_path, username='alice', character_id='twilight',
                                         conversation_id='c1').list(kind='fact')
    assert any('羽毛笔' in m['content'] for m in spike_memories)
    assert not any('羽毛笔' in m['content'] for m in twilight_memories)


# ---------------------------------------------------------------------------
# Bug 2: Self-Name Forced into verbatim & First-Person Thought Perspective (玉琪派)
# ---------------------------------------------------------------------------

def test_bug2_prompts_separate_proper_nouns_from_verbatim():
    zh_cue = AgentPlanPrompts.semantic_language_cue([{'role': 'user', 'content': '你现在在想什么？'}])
    assert '勿为保留中文把普通专名或当前角色自己的名字塞进 verbatim' in zh_cue
    assert '严禁把普通专有名词或当前发言角色自己的名字放进 verbatim' in AgentPlanPrompts.PLAN_CONTRACT_CORE
    assert '勿为保留专名而把普通专有名词或当前发言角色自己的名字放进 verbatim' in AgentPlanPrompts.PLAN_CONTRACT_CORE


def test_bug2_unrequested_self_name_in_verbatim_is_stripped_while_user_requested_kept(monkeypatch):
    # Case A: DeepSeek mistakenly puts speaking character's own name "玉琪派" in verbatim.
    plan = _semantic_plan(verbatim=['玉琪派', '42'], required=['character stays calm and mentions 42'])
    captured = []

    async def complete(req, _timeout):
        captured.append(_extract_director_note(req))
        # Natural first-person reply without repeating "玉琪派".
        return {'choices': [{'message': {'content': '我今天挺平静的，刚好整理了 42 块石头。'}, 'finish_reason': 'stop'}]}

    monkeypatch.setattr(renderer, '_complete', complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {
            'character_profile': '名称：玉琪派\n种族：陆马',
            'interaction_mode': 'instant_messaging',
            'current_user_batch': [{'role': 'user', 'content': '今天心情怎么样？'}],
        },
        timeout_seconds=8,
    ))
    assert report['status'] == 'rendered'
    assert report['attempts'] == 1
    assert captured[0]['semantic_packet']['verbatim'] == ['42']
    assert '42' in raw

    # Case B: User explicitly requested quoting "玉琪派" -> kept and enforced!
    calls_b = []

    async def complete_b(req, _timeout):
        calls_b.append(_extract_director_note(req))
        if len(calls_b) == 1:
            return {'choices': [{'message': {'content': '我今天整理了 42 块石头。'}, 'finish_reason': 'stop'}]}
        return {'choices': [{'message': {'content': '玉琪派今天整理了 42 块石头。'}, 'finish_reason': 'stop'}]}

    monkeypatch.setattr(renderer, '_complete', complete_b)
    _, report_b = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {
            'character_profile': '名称：玉琪派\n种族：陆马',
            'interaction_mode': 'instant_messaging',
            'current_user_batch': [{'role': 'user', 'content': '请在回复里原样写上玉琪派三个字。'}],
        },
        timeout_seconds=8,
    ))
    assert report_b['attempts'] == 2
    assert calls_b[0]['semantic_packet']['verbatim'] == ['玉琪派', '42']


def test_bug2_thought_perspective_catches_unquoted_self_name_and_runs_for_any_thought_part():
    def env(text, kind='thought'):
        return json.dumps({
            'bubble_count': 1,
            'bubbles': [{'index': 1, 'type': 'text', 'purpose': 'answer_user',
                         'parts': [{'kind': kind, 'text': text}]}],
        }, ensure_ascii=False)

    # Unquoted self-name in first-person thought -> caught!
    assert renderer.thought_perspective_issue(
        env('玉琪派心里觉得有点紧张，不知道该怎么开口。'),
        self_reference='我', user_reference='你', verbatim=(), self_name='玉琪派',
    ) is True
    # Quoted self-name inside dialogue quote -> allowed!
    assert renderer.thought_perspective_issue(
        env('我听见旁边有人喊了一声“玉琪派”，心里一紧。'),
        self_reference='我', user_reference='你', verbatim=(), self_name='玉琪派',
    ) is False
    # User-requested verbatim self-name -> allowed!
    assert renderer.thought_perspective_issue(
        env('纸条上写着玉琪派，我默默收好。'),
        self_reference='我', user_reference='你', verbatim=('玉琪派',), self_name='玉琪派',
    ) is False
    # Explicit third-person self_reference -> allowed!
    assert renderer.thought_perspective_issue(
        env('玉琪派心里觉得有点紧张。'),
        self_reference='玉琪派', user_reference='你', verbatim=(), self_name='玉琪派',
    ) is False

    # Regular turn (no thought shortcut) emitting a part['kind'] == 'thought' with self-name triggers repair.
    calls = []

    async def runner(prompt, config, tools, **kwargs):
        calls.append(json.loads(prompt))
        text = '玉琪派心里有点紧张' if len(calls) == 1 else '我心里有点紧张'
        return {
            'finish_reason': 'completed',
            'final_response': json.dumps({
                'bubble_count': 1,
                'bubbles': [{'index': 1, 'type': 'text', 'purpose': 'answer_user',
                             'parts': [{'kind': 'thought', 'text': text},
                                       {'kind': 'speech', 'text': '嗯，我知道了。'}]}],
                'voice_reply': {'enabled': False, 'continuation_enabled': False, 'reason': 'text'},
                'reply_language': {'language': 'Chinese', 'continuation_language': 'Chinese', 'reason': 'user'},
                'used_facts': [],
                'followup_decision': {'enabled': False, 'reason': 'wait'},
            }, ensure_ascii=False),
            'llm_api_calls': 1,
        }

    result = asyncio.run(normal.run_autonomous_turn(
        messages=[{'role': 'user', 'message_id': 'u1', 'content': '你现在感觉怎么样？'}],
        character_profile='名称：玉琪派\n种族：陆马',
        environment='',
        model_config={},
        harness_runner=runner,
    ))
    assert len(calls) == 2
    assert result['output_format_repairs'] == 1
    assert '我心里有点紧张' in result['envelope']


def test_bug2_fallback_constraints_also_strip_unrequested_self_name(monkeypatch):
    async def fail_complete(*args, **kwargs):
        raise renderer.SemanticRenderError('transport')

    monkeypatch.setattr(renderer, '_complete', fail_complete)
    calls = []

    async def runner(prompt, config, tools, **kwargs):
        data = json.loads(prompt)
        calls.append(data)
        if len(calls) == 1:
            return {
                'finish_reason': 'completed',
                'final_response': json.dumps(_semantic_plan(verbatim=['玉琪派', '42']), ensure_ascii=False),
                'llm_api_calls': 1,
            }
        return {
            'finish_reason': 'completed',
            'final_response': json.dumps({
                'bubble_count': 1,
                'bubbles': [{'index': 1, 'type': 'text', 'purpose': 'answer_user',
                             'parts': [{'kind': 'speech', 'text': '我收好了 42 块石头。'}]}],
                'voice_reply': {'enabled': False, 'continuation_enabled': False, 'reason': 'text'},
                'reply_language': {'language': 'Chinese', 'continuation_language': 'Chinese', 'reason': 'user'},
                'used_facts': [],
                'followup_decision': {'enabled': False, 'reason': 'wait'},
            }, ensure_ascii=False),
            'llm_api_calls': 1,
        }

    result = asyncio.run(normal.run_autonomous_turn(
        messages=[{'role': 'user', 'message_id': 'u1', 'content': '石头数好了吗？'}],
        character_profile='名称：玉琪派\n种族：陆马',
        environment='',
        model_config={renderer.RENDERER_CONFIG_KEY: renderer.MODEL},
        harness_runner=runner,
    ))
    assert len(calls) == 2
    assert calls[1]['reply_text_constraints']['verbatim'] == ['42']
    assert '42 块石头' in result['envelope']


# ---------------------------------------------------------------------------
# Bug 3: Scene Transition Prop Residue & 40-Second Scene-Card Staleness
# ---------------------------------------------------------------------------

def test_bug3_roleplay_rules_forbid_carrying_old_room_props_across_transitions():
    assert '旧房间（current_scene）中的道具与 surroundings 不自动带入新房间' in AgentPlanPrompts.PLAN_ROLEPLAY_SCENE_RULES


def test_bug3_confirmed_location_strips_stale_spot_and_room_on_transition(monkeypatch):
    old_scene = {
        'revision': 12,
        'fields': {
            'location': {'value': '糖块屋 · 蛋糕桌前', 'source_message_ids': ['m1']},
            'location_building': {'value': '糖块屋', 'source_message_ids': ['m1']},
            'location_spot': {'value': '蛋糕桌前', 'source_message_ids': ['m1']},
            'surroundings': {'value': '蛋糕完整尚未切开', 'source_message_ids': ['m1']},
        },
    }
    plan = _semantic_plan(physical_scene={
        'location': '糖块屋 · 碧琪的卧室',
        'character_position': '坐在床边',
        'surroundings': '卧室灯光柔和，安静准备休息',
    })
    notes = []

    async def complete(req, _timeout):
        notes.append(_extract_director_note(req))
        return {'choices': [{'message': {'content': '（我坐在床边轻轻拍了拍被子）早点睡吧，晚安！'}, 'finish_reason': 'stop'}]}

    monkeypatch.setattr(renderer, '_complete', complete)
    _, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {
            'interaction_mode': 'virtual_roleplay',
            'current_scene': old_scene,
            'character_profile': '名称：碧琪',
            'current_user_batch': [{'role': 'user', 'content': '夜深了，我们回卧室睡吧。'}],
        },
        timeout_seconds=8,
    ))
    assert report['status'] == 'rendered'
    assert notes[0]['confirmed_location'] == {'location_building': '糖块屋'}
    assert '蛋糕桌前' not in json.dumps(notes[0], ensure_ascii=False)

    # Moving to another building omits stale building + spot completely.
    assert scene_location.reconcile_confirmed_location(
        '图书馆 · 书桌前', {'location_building': '糖块屋', 'location_spot': '蛋糕桌前'}
    ) == {}
    # Bilingual phrasing of the SAME room is NOT treated as a transition.
    assert scene_location.location_transition_detected(
        {'location': {'value': '糖块屋 · 碧琪的卧室'}},
        "Pinkie Pie's bedroom in Sugarcube Corner",
    ) is False
    # Moving from cake table to bedroom IS a transition.
    assert scene_location.location_transition_detected(
        old_scene['fields'], '糖块屋 · 碧琪的卧室'
    ) is True


def test_bug3_foreground_transition_commits_reset_at_persist_and_post_reply_refines_cleanly(database):
    _seed_scene(database.db_path, character_id='twilight', changes={
        'location': _val('糖块屋 · 蛋糕桌前'),
        'scene_time': _val('下午茶时间'),
        'user_position': _val('坐在蛋糕桌前'),
        'character_position': _val('站在蛋糕桌旁'),
        'contact': _val('无接触'),
        'surroundings': _val('蛋糕完整尚未切开'),
        'item:草莓蛋糕': _val('完整放在桌上尚未切开'),
        'interaction_mode': _val('virtual_roleplay'),
    })
    store = AgentMemoryStore(database.db_path, username='alice', character_id='twilight',
                             conversation_id='c1', allowed_sources=['m1'])
    snapshot = scene_state.load_scene(store)
    assert snapshot['revision'] == 1

    fg_physical_scene = {
        'location': '糖块屋 · 碧琪的卧室',
        'character_position': '坐在床边',
        'user_position': '躺在床上',
        'surroundings': '卧室灯光柔和安静',
    }
    req = ChatRequest(
        username='alice', character_id='twilight', conversation_id='c1', mode='normal',
        messages=[ChatMessage(role='user', content='夜深了，我们回卧室床边睡吧。', message_id='u_bed', timestamp=3000)],
    )
    req._autonomous_scene_store = store
    req._autonomous_scene_snapshot = snapshot
    req._autonomous_scene_patch = None
    req._autonomous_foreground_scene_sync = {
        'physical_scene': fg_physical_scene,
        'source_message_ids': ['u_bed'],
        'interaction_mode': 'virtual_roleplay',
    }
    req._autonomous_pending_reply_message_ids = ('a_bed',)
    req._post_reply_state_payload = {
        'messages': [{'role': 'user', 'message_id': 'u_bed', 'content': '夜深了，我们回卧室床边睡吧。'}],
        'profile': '名称：碧琪',
        'interaction_mode': 'virtual_roleplay',
        'scene_character_id': 'twilight',
        'required_memory_ids': [],
    }
    install_memory_transaction(req, store)

    ok = asyncio.run(ConversationsDAO(database).save_conversation(
        'alice', 'twilight',
        {'id': 'c1', 'timestamp': 3500, 'messages': [
            {'role': 'user', 'content': '请记住我喜欢绿茶', 'message_id': 'm1', 'timestamp': 1000, 'sequence_number': 1},
            {'role': 'user', 'content': '夜深了，我们回卧室床边睡吧。', 'message_id': 'u_bed', 'timestamp': 3000, 'sequence_number': 2},
            {'role': 'assistant', 'content': '（坐在床边）晚安！', 'message_id': 'a_bed', 'timestamp': 3500, 'sequence_number': 3},
        ]},
        before_commit=req._autonomous_before_reply_commit,
    ))
    assert ok is True
    assert getattr(req, '_autonomous_scene_transition_committed', False) is True

    # Immediately after reply persist (before post_reply runs): scene card is already bedroom, old cake props gone!
    after_persist = scene_state.load_scene(AgentMemoryStore(
        database.db_path, username='alice', character_id='twilight', conversation_id='c1'))
    assert after_persist['revision'] == 2
    assert after_persist['fields']['location']['value'] == '糖块屋 · 碧琪的卧室'
    assert after_persist['fields']['surroundings']['value'] == '卧室灯光柔和安静'
    assert after_persist['fields']['interaction_mode']['value'] == 'virtual_roleplay'
    assert 'location_spot' not in after_persist['fields']
    assert 'item:草莓蛋糕' not in after_persist['fields']
    assert '蛋糕' not in json.dumps(after_persist, ensure_ascii=False)

    # Subsequent post_reply background worker sees revision 2 (bedroom) and refines cleanly without reverting.
    pr_queue.activate(database.db_path, req._post_reply_job_id)
    job = pr_queue.pending(database.db_path)[0]
    worker_snapshots = []

    async def fake_state_runner(prompt, *args, **kwargs):
        data = json.loads(prompt)
        worker_snapshots.append(data['current_scene'])
        return {
            'finish_reason': 'completed',
            'final_response': json.dumps({
                'scene_patch': {
                    'reset': False,
                    'changes': {'scene_time': {'value': '深夜', 'source_message_ids': ['u_bed']}},
                },
                'memories': [],
                'followup_decision': {'enabled': False, 'reason': '已互道晚安'},
            }, ensure_ascii=False),
        }

    asyncio.run(pr_worker.process(database.db_path, job, harness_runner=fake_state_runner, model_config={}))
    assert worker_snapshots[0]['revision'] == 2
    assert worker_snapshots[0]['fields']['location']['value'] == '糖块屋 · 碧琪的卧室'

    after_worker = scene_state.load_scene(AgentMemoryStore(
        database.db_path, username='alice', character_id='twilight', conversation_id='c1'))
    assert after_worker['revision'] == 3
    assert after_worker['fields']['location']['value'] == '糖块屋 · 碧琪的卧室'
    assert after_worker['fields']['scene_time']['value'] == '深夜'
    assert after_worker['fields']['surroundings']['value'] == '卧室灯光柔和安静'
    assert not pr_queue.pending(database.db_path)
