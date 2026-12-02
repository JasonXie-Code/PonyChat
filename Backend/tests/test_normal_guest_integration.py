"""Real live intake, guest handler, Agent preparation, SSE and SQLite delivery."""
import asyncio
import json
import sqlite3
import sys
from datetime import datetime, timezone

import pytest

from test_autonomous_upgrade_integration import database
from test_autonomous_normal import model_result
from expression_skill_contract import read_expression_contract
from Backend.chat_modules import service, live_turn, harness_runtime
from Backend.chat_modules import normal_speaker
from Backend.chat_modules.live_reply_batch import ReplyBatch
from Backend.utils import ChatMessage, ChatRequest


@pytest.mark.parametrize(("already_running", "use_renderer"), [(False, False), (True, False), (False, True)])
def test_explicit_guest_flows_through_actual_handler_and_original_window(
        database, monkeypatch, already_running, use_renderer):
    from Backend.routes import auth
    from Backend import background_jobs
    from Backend.chat_modules import state, normal_nonstream, semantic_reply_renderer, temp_group_session
    from Backend.chat_modules.service_impl import chat_request_helpers

    # This test specifically exercises the legacy server-side handoff_reply chain
    # when temporary group auto-continue is disabled.
    monkeypatch.setattr(temp_group_session, "TEMP_GROUP_AUTO_CONTINUE_ENABLED", False)

    async def noop(*args, **kwargs): return None
    async def verify(_token): return "alice"
    async def authenticated(req, client, token, model):
        assert req.username == "alice"
        model_config = {"model_name": "synthetic"}
        if use_renderer:
            model_config[semantic_reply_renderer.RENDERER_CONFIG_KEY] = semantic_reply_renderer.MODEL
        return {"active_model": model_config, "request_tokens": 0,
                "client_id": client, "character_id": req.character_id,
                "username": req.username, "effective_username": req.username}

    # Keep database, routing, speaker profiles, Agent preparation and persistence
    # real. Replace account verification, external generation and notifications.
    for name, module in list(sys.modules.items()):
        if not name.startswith("Backend") or module is None:
            continue
        if hasattr(module, "get_database"):
            monkeypatch.setattr(module, "get_database", lambda: database)
        if hasattr(module, "save_chat_debug_log"):
            monkeypatch.setattr(module, "save_chat_debug_log", noop)
    monkeypatch.setattr(auth, "auth_token_verify", verify)
    monkeypatch.setattr(service, "resolve_auth_and_quota", authenticated)
    monkeypatch.setattr(service, "_normal_reply_debounce_ms", lambda: 0)
    monkeypatch.setattr(service, "_is_new_contact_opening", noop)
    # The prompt still uses the actual character database and reference tools.
    async def user_context(*args, **kwargs): return "合成测试用户"
    monkeypatch.setattr(service, "build_user_context", user_context)
    for module in (service, state, normal_nonstream, chat_request_helpers):
        monkeypatch.setattr(module, "is_generation_current", lambda *a, **kw: True)
    monkeypatch.setattr(service.generation_locker, "release", noop)
    monkeypatch.setattr(service.manager, "broadcast_to_user", noop)
    monkeypatch.setattr(service.manager, "broadcast_sync", noop)
    monkeypatch.setattr(service.manager, "is_active_chat", lambda *a, **kw: True)
    monkeypatch.setattr(background_jobs, "create_tracked_task", lambda coro, **kw: asyncio.create_task(coro))
    if use_renderer:
        from Backend.chat_modules import assets

        async def recall_sticker(*args, **kwargs):
            return [{'ref': 'platform:test-sticker', 'asset_id': 'test-sticker',
                     'name': '碧琪打招呼', 'detail': '碧琪笑着打招呼'}]

        monkeypatch.setattr(assets, '_recall_platform_candidates', recall_sticker)

    with sqlite3.connect(database.db_path) as conn:
        conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content,timestamp,sequence_number) "
                     "VALUES('secret','secret','c1','user','很早的主角色私聊秘密',1,0)")
        conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content,timestamp,sequence_number,speaker_character_id) "
                     "VALUES('secret-reply','secret-reply','c1','assistant','我保密。',2,0,'twilight')")
        # Eleven completed public exchanges before m1+old-reply (12 rounds total before @碧琪),
        # keeping 'secret' strictly outside the 12-round guest window.
        for index in range(11):
            base_ts = 10 + index * 20
            conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content,timestamp,sequence_number) "
                         "VALUES(?,?,'c1','user','公开话题',?,?)", (f'past{index}', f'past{index}', base_ts, index * 2 + 1))
            conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content,timestamp,sequence_number,speaker_character_id) "
                         "VALUES(?,?,'c1','assistant','公开回复',?,?,'twilight')",
                         (f'past-reply-{index}', f'past-reply-{index}', base_ts + 5, index * 2 + 2))
        conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content,timestamp,speaker_character_id) "
                     "VALUES('old-reply','old-reply','c1','assistant','我们继续这个话题。',1500,'twilight')")
        for cid, name in (("twilight", "暮光闪闪"), ("pinkie", "碧琪")):
            conn.execute("UPDATE characters SET data=? WHERE id=?", (json.dumps({
                "name": name, "profileIntro": name + "的独立档案", "profileSpecies": "小马"}), cid))

    async def scenario():
        first_started, finish_first = asyncio.Event(), asyncio.Event()
        later_started, finish_later = asyncio.Event(), asyncio.Event()
        later_round = False
        private_recall = False
        generated = []
        rendered = []

        async def read_reply_skills(tools):
            if use_renderer:
                await tools['load_chat_skill'].callback({'name': 'reply_expression'})
            else:
                await read_expression_contract(tools)

        def agent_reply(text, mid):
            """Synthetic Agent delivery; the envelope must satisfy the delivery contract."""
            value = model_result(text)
            data = json.loads(value['final_response'])
            data['reply_language']['language'] = 'Chinese'
            from Backend.chat_modules.autonomous_scene_state import FIELDS
            # These synthetic messages establish no scene facts; initialize as unknown.
            data['scene_patch'] = {'reset': False, 'changes': {
                field: {'value': None, 'source_message_ids': [mid]} for field in sorted(FIELDS)}}
            if use_renderer:
                data['semantic_packet'] = {
                    'intent': '承接用户的当前话题',
                    'state': {'emotion': '', 'physical': '', 'relationship': ''},
                    'verbatim': [], 'forbidden': {'literal': [], 'semantic': []},
                }
                data['bubbles'][0]['parts'] = [{'kind': 'speech', 'required': [text],
                    'optional': {'preferred': [], 'allowed': []}}]
            return {**value, 'final_response': json.dumps(data, ensure_ascii=False)}

        async def write_reply(request, timeout_seconds):
            speaker = generated[-1][0]
            system = request['messages'][0]['content']
            last_user = request['messages'][-1]['content']
            marker = '<director_note>\n'
            start = last_user.index(marker) + len(marker)
            material = json.loads(last_user[start:last_user.index('\n</director_note>', start)])
            rendered.append((speaker, system, material, request['messages']))
            text = material['required'][0]
            if group := material.get('group_chat'):
                text = f"[发言者：{group['current_speaker']['name']}] {text}"
            return {"choices": [{"message": {"content": text}}]}

        if use_renderer:
            monkeypatch.setattr(semantic_reply_renderer, '_complete', write_reply)

        async def runner(prompt, model, tools, **kwargs):
            task = json.loads(prompt)
            profile = task["character_profile"]
            speaker = "pinkie" if "碧琪的独立档案" in profile else "twilight"
            generated.append((speaker, task))
            # The Agent refuses to deliver before an interaction mode is read; this
            # guest chat is ordinary instant messaging.
            await tools["load_chat_skill"].callback({"name": "instant_messaging"})
            await tools["read_character_reference"].callback({"query": "独立档案"})
            if private_recall:
                seen = await tools['read_group_experience'].callback({'limit': 40})
                text = json.dumps(seen, ensure_ascii=False)
                assert '青色晚风' in text and '请记住我喜欢绿茶' in text
                assert '很早的主角色私聊秘密' not in text
                # Ordinary private chat still completes the serial expression reads.
                await read_reply_skills(tools)
                return agent_reply('我记得参加了群聊，后来紫悦说了青色晚风。',
                                   task['latest_user_message']['message_id'])
            if speaker == "twilight" and already_running and len(generated) == 1:
                first_started.set()
                await finish_first.wait()
            if later_round and speaker == "twilight":
                channel = kwargs.get("input_channel")
                assert channel is live_turn.active_turn("alice", "twilight")
                later_started.set()
                await finish_later.wait()
                # Intake is a merged ReplyBatch now: the retired per-turn inbox
                # was drained with take_pending() and folded in through
                # prepare_input()/try_seal(), while batch intake cancels the
                # in-flight attempt and re-runs the same turn with one merged
                # request. The same intent is therefore observed as: the
                # supplement belongs to this turn's admitted batch, this
                # attempt's model input carries it, nothing is left queued
                # behind the turn, and the turn still owns the reply.
                assert isinstance(channel, ReplyBatch)
                assert "supplement" in channel.known
                assert channel.revision >= 2
                merged = task.get("current_user_batch") or []
                assert {"ordinary", "supplement"} <= {row.get("message_id") for row in merged}
                assert any(row.get("content") == "还有时间问题" for row in merged)
                assert not channel.pending
                assert not channel.delivered
                await tools["handoff_reply"].callback({"reply_character_id": "pinkie", "reason": "请碧琪安排后续"})
            if speaker == "pinkie":
                assert "【当前临时群聊】" in task["environment"]
                assert "本轮只由「碧琪」(pinkie) 发言" in task["environment"]
                assert kwargs.get("input_channel") is None
                assert '很早的主角色私聊秘密' not in json.dumps(task, ensure_ascii=False)
                older = await tools['read_history'].callback({'limit': 40})
                assert '很早的主角色私聊秘密' not in json.dumps(older, ensure_ascii=False)
                secret = await tools['read_original_messages'].callback({'message_ids': ['secret']})
                assert secret['messages'] == []
                if not later_round:
                    if use_renderer:
                        expression = await tools['decide_chat_expression'].callback({
                            'medium': 'sticker', 'use': 'proactive',
                            'scores': {'scene': 3, 'persona': 1, 'value': 2, 'preference': 0, 'recent': 0},
                        })
                        assert expression['approved']
                        candidates = await tools['search_stickers'].callback({'query': '碧琪打招呼'})
                        sticker = await tools['stage_sticker'].callback({
                            'asset_ref': candidates['candidates'][0]['ref'], 'placement': 'after_text',
                        })
                        assert sticker['staged']
                    await tools["handoff_reply"].callback({"reply_character_id": "twilight", "reason": "请紫悦接着评价"})
            # Every real character request is an Agent turn, so each one completes
            # the serial expression reads (including after a live-input refresh).
            await read_reply_skills(tools)
            # The synthetic model answers each round with its own wording, as a
            # real one would: a verbatim repeat of the previous assistant message
            # is suppressed by the reply-level duplicate guard.
            if later_round:
                reply_text = "时间安排我也记下了，青色晚风。" if speaker == "twilight" else "后续时间安排我来盯着。"
            else:
                reply_text = "我接着说这个话题，青色晚风。" if speaker == "twilight" else "我来评价刚才的话题。"
            return agent_reply(reply_text, task['latest_user_message']['message_id'])
        monkeypatch.setattr(harness_runtime, "run_harness_turn", runner)

        def incoming(text, mid):
            return ChatRequest(username="alice", character_id="twilight", conversation_id="c1",
                mode="normal", memory_enabled=True,
                messages=[ChatMessage(role="user", content=text, message_id=mid, timestamp=2000)])

        async def send(req):
            return await live_turn.normal_live_response(req, "android", "isolated-token", {},
                use_json=True, handler=service.handle_chat_request)

        initial, initial_turn = None, None
        if already_running:
            initial = asyncio.create_task(send(incoming("碧琪你来评价一下", "intro")))
            await asyncio.wait_for(first_started.wait(), 3)
            initial_turn = live_turn.active_turn("alice", "twilight")
        called = asyncio.create_task(send(incoming("@碧琪", "at")))
        if initial is not None:
            # An addressed message arriving mid-turn is absorbed by the running
            # batch (admitted after persistence, revision bumped, in-flight
            # attempt cancelled and re-run) instead of waiting in a separate
            # routing queue, so the running turn keeps ownership and resolves
            # the new speaker on its re-run. That is what routing_waiting used
            # to assert. Admission is only observable once its persistence
            # finishes, so wait for the merge instead of sleeping.
            async def wait_for_addressed_merge():
                while "at" not in initial_turn.known:
                    await asyncio.sleep(0.01)
            await asyncio.wait_for(wait_for_addressed_merge(), 3)
            merged_turn = live_turn.active_turn("alice", "twilight")
            assert isinstance(merged_turn, ReplyBatch)
            assert merged_turn is initial_turn
            assert not merged_turn.delivered
            assert "at" in merged_turn.known
            assert merged_turn.revision >= 2
            finish_first.set()
            first_response = await asyncio.wait_for(initial, 5)
            assert not any(e.get("type") == "error" for e in json.loads(first_response.body)["events"])
        response = await asyncio.wait_for(called, 8)
        events = json.loads(response.body)["events"]
        assert not any(e.get("type") == "error" for e in events), events
        assert any(e.get("speaker_character_id") == "pinkie" for e in events), events
        if use_renderer:
            assets = [event for event in events if event.get('type') == 'assistant_asset']
            assert len(assets) == 1
            sticker = assets[0]
            assert sticker['speaker_character_id'] == 'pinkie' and sticker['speaker_name'] == '碧琪'
            assert sticker['attachment']['asset_id'] == 'test-sticker'
            assert next(i for i, event in enumerate(events) if event.get('content') == '我来评价刚才的话题。') < events.index(sticker)
            with sqlite3.connect(database.db_path) as conn:
                assert conn.execute('''SELECT m.speaker_character_id, m.conversation_id, a.asset_id
                    FROM messages m JOIN message_attachments a
                    ON a.conversation_id = m.conversation_id AND a.message_id = m.message_id
                    WHERE m.message_id = ?''', (sticker['message_id'],)).fetchone() == ('pinkie', 'c1', 'test-sticker')
        if initial is not None:
            # Both acknowledgements name the one running job: the addressed
            # message joined that turn instead of opening a new one.
            def accepted_job_ids(payload):
                return [e.get("job_id") for e in json.loads(payload.body)["events"]
                        if e.get("type") == "accepted"]
            assert accepted_job_ids(first_response) == accepted_job_ids(response) == [merged_turn.job_id]
        # Handoff uses a second real character request, not the first Agent
        # impersonating the other character inside its own response.
        assert [speaker for speaker, _ in generated] == (
            ["twilight", "pinkie", "twilight"] if already_running else ["pinkie", "twilight"])
        later_round = True
        ordinary = asyncio.create_task(send(incoming("那后续应该怎么安排？", "ordinary")))
        await asyncio.wait_for(later_started.wait(), 3)
        supplement = asyncio.create_task(send(incoming("还有时间问题", "supplement")))
        async def wait_for_merge():
            # Merged input lands in batch.known, not in the retired LiveTurn inbox.
            while True:
                turn = live_turn.active_turn("alice", "twilight")
                if turn is not None and "supplement" in turn.known:
                    return turn
                await asyncio.sleep(0.01)
        continued_turn = await asyncio.wait_for(wait_for_merge(), 3)
        assert isinstance(continued_turn, ReplyBatch)
        assert not continued_turn.delivered
        assert {"ordinary", "supplement"} <= continued_turn.known
        assert continued_turn.revision >= 2
        finish_later.set()
        continued, joined = await asyncio.wait_for(asyncio.gather(ordinary, supplement), 8)
        for result in (continued, joined):
            continued_events = json.loads(result.body)["events"]
            assert not any(e.get("type") == "error" for e in continued_events), continued_events
            assert any(e.get("speaker_character_id") == "pinkie" for e in continued_events)
            assert not any(e.get("type") == "normal_handoff_request" for e in continued_events)
        assert [speaker for speaker, _ in generated[-2:]] == ["twilight", "pinkie"]
        with sqlite3.connect(database.db_path) as conn:
            rows = conn.execute("SELECT role,content,speaker_character_id,conversation_id FROM messages "
                                "WHERE message_id='at' OR (role='assistant' AND conversation_id='c1')").fetchall()
        assert sum(r[0] == "user" and r[1] == "@碧琪" for r in rows) == 1
        assert sum(r[0] == "assistant" and r[2] == "pinkie" and r[3] == "c1" for r in rows) == (3 if use_renderer else 2)
        assert all(r[3] == "c1" for r in rows)
        assert all('[发言者：' not in (row[1] or '') for row in rows if row[0] == 'assistant')
        assert all('[发言者：' not in event.get('content', '') for event in events)
        from Backend.agent_memory.participants import read_group_experience
        assert not read_group_experience(database.db_path, username='alice', character_id='outsider')
        private_recall = True
        private = ChatRequest(username='alice', character_id='pinkie', conversation_id='private-pinkie',
            mode='normal', memory_enabled=True, messages=[ChatMessage(role='user',
            content='刚才你参加的群聊，后来紫悦说了什么？', message_id='private-question', timestamp=99999999)])
        private_response = await asyncio.wait_for(send(private), 6)
        private_events = json.loads(private_response.body)['events']
        assert not any(e.get('type') == 'error' for e in private_events), private_events
        assert any('青色晚风' in e.get('content', '') for e in private_events)
        if use_renderer:
            assert [speaker for speaker, _, _, _ in rendered] == ["pinkie", "twilight", "twilight", "pinkie", "pinkie"]
            assert 'group_chat' not in rendered[-1][2]
            for index, (speaker, system, material, wire_messages) in enumerate(rendered[:-1]):
                assert '只写当前发言角色' in system
                group = material['group_chat']
                expected_name = '碧琪' if speaker == 'pinkie' else '暮光闪闪'
                assert group['main_character'] == {'id': 'twilight', 'name': '暮光闪闪'}
                assert group['current_speaker'] == {'id': speaker, 'name': expected_name}
                assert group['mention_only'] == (index == 0)
                wire_text = json.dumps(wire_messages, ensure_ascii=False)
                if speaker == 'pinkie':
                    assert '很早的主角色私聊秘密' not in wire_text
                assistant_turns = '\n'.join(m['content'] for m in wire_messages if m['role'] == 'assistant')
                assert assistant_turns
                if speaker == 'pinkie':
                    assert '[发言者：暮光闪闪]' in assistant_turns
                if index and speaker == 'twilight':
                    assert '[发言者：碧琪]' in assistant_turns
        # The normal review job can consume exactly the same granted originals
        # and write an episode into Pinkie's shared Agent Memory store.
        from Backend.agent_memory import jobs
        from Backend.agent_memory.store import AgentMemoryStore
        async def review_runner(prompt, model, tools, **kwargs):
            raw = json.loads(prompt)['recent_raw_messages']['messages']
            evidence = next(row for row in raw if '青色晚风' in row.get('content', '')
                            and row.get('conversation_id') == 'c1')
            await tools['stage_memory'].callback({'kind': 'fact', 'category': 'episode',
                'certainty': 'observed', 'content': '我参加过临时群聊，听到紫悦提起青色晚风。', 'importance': 6,
                'source_message_ids': [evidence['message_id']],
                'occurred_at': datetime.fromtimestamp(evidence['timestamp']/1000, timezone.utc).isoformat()})
            return {'finish_reason': 'completed', 'final_response': '{"needs_more":true}', 'llm_api_calls': 1}
        async def profile(*args): return '碧琪的独立档案'
        jobs.enqueue(database.db_path, 'alice', 'pinkie', immediate=True)
        reviewed = await jobs.run_one(database.db_path, {}, profile, username='alice', character_id='pinkie',
                                      harness_runner=review_runner)
        assert any(row['category'] == 'episode' for row in reviewed['saved'])
        personal = AgentMemoryStore(database.db_path, username='alice', character_id='pinkie',
                                    conversation_id=private.conversation_id)
        assert any('青色晚风' in row['content'] for row in personal.list(category='episode'))
        await database.close()
    asyncio.run(scenario())
