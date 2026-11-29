"""Real service/routing/SQLite/SSE; only the external model and account are synthetic."""
import asyncio
import json
import sqlite3
import sys
import os
import time
from pathlib import Path

import pytest

from test_autonomous_upgrade_integration import database
from test_autonomous_normal import model_result
from expression_skill_contract import read_expression_contract
from Backend.chat_modules import service, live_turn, harness_runtime
from Backend.utils import ChatMessage, ChatRequest


def test_delivered_timestamps_interleave_user_inputs_and_survive_later_saves(database, monkeypatch):
    from Backend.chat_modules import autonomous_prompt_skills, autonomous_service
    from Backend.chat_modules.live_reply_batch import ReplyBatch
    from Backend.chat_modules.normal_delivery import NormalDeliverySession
    from Backend.db.conversations_dao import ConversationsDAO
    from Backend import delivery_outbox

    async def noop(**kwargs):
        pass

    monkeypatch.setattr(delivery_outbox, 'enqueue_chat_complete', noop)
    monkeypatch.setattr(service, 'get_database', lambda: database)
    dao = ConversationsDAO(database)
    req = ChatRequest(username='alice', character_id='twilight', conversation_id='c1', mode='normal', messages=[])

    async def scenario():
        initial = {'id': 'c1', 'messages': [
            dict(role='user', message_id='start', content='聊聊吧', timestamp=1000),
            dict(role='assistant', message_id='first', content='好呀', timestamp=2000),
            dict(role='assistant', message_id='later', content='树下很安静', timestamp=2001),
        ]}
        assert await dao.save_conversation(req.username, req.character_id, initial)
        session = NormalDeliverySession()
        session.register(req, ['first', 'later'], database.db_path)
        first, later = [dict(type='assistant_paragraph', id=mid) for mid in ['first', 'later']]
        try:
            await session.release(first, req, delay_seconds=0)
            initial['messages'].extend([
                dict(role='user', message_id='instruction', content='请描述心理活动',
                     timestamp=first['timestamp'] + 1, system_instruction='thought'),
                dict(role='user', message_id='note', content='在这里等一会', timestamp=first['timestamp'] + 2),
            ])
            assert await dao.save_conversation(req.username, req.character_id, initial)
            await session.release(later, req, delay_seconds=.025)
        finally:
            await session.finish()

        async def stored():
            return (await dao.load_conversations(req.username, req.character_id))[0]['messages']

        expected = ['start', 'first', 'instruction', 'note', 'later']
        messages = {m['message_id']: m for m in await stored()}
        assert list(messages)[-5:] == expected
        assert messages['instruction']['system_instruction'] == 'thought'
        for event in [first, later]:
            assert messages[event['id']]['timestamp'] == event['timestamp']
        original_sequences = {mid: messages[mid]['sequence_number'] for mid in expected}
        assert original_sequences['later'] < original_sequences['instruction']

        stale_snapshot = {
            'id': 'c1',
            'messages': [dict(messages[mid], timestamp=2000) if mid in {'first', 'later'} else messages[mid]
                         for mid in expected],
        }
        assert await dao.save_conversation(req.username, req.character_id, stale_snapshot)
        subsequent = {m['message_id']: m for m in await stored()}
        assert list(subsequent)[-5:] == expected
        assert {mid: subsequent[mid]['sequence_number'] for mid in expected} == original_sequences

        queued = req.model_copy(update={'messages': [ChatMessage(**messages[mid]) for mid in ['instruction', 'note']]})
        batch = ReplyBatch(queued, 'android')
        batch.predecessor = ReplyBatch(req, 'android')
        batch.input_ids.update(['instruction', 'note'])
        queued._normal_reply_batch = batch
        await service._rebuild_android_normal_request_from_server_history(queued, client_id='android')
        assert [m.message_id for m in queued.messages][-3:] == ['later', 'instruction', 'note']

        # The dice event finishes generating after the previous reply has ended.
        # Its position is still the time the user tapped, even without a predecessor.
        event = dict(role='user', message_id='dice', content='起风了', timestamp=first['timestamp'] + 3,
                     system_instruction='random_event')
        assert await dao.save_conversation(req.username, req.character_id,
                                           {'id': 'c1', 'messages': [*await stored(), event]})
        assert [row['message_id'] for row in await stored()][-2:] == ['dice', 'later']
        delayed = req.model_copy(update={'messages': [ChatMessage(**event)]})
        delayed._normal_reply_batch = ReplyBatch(delayed, 'android')
        delayed._normal_reply_batch.input_ids.add('dice')
        await service._rebuild_android_normal_request_from_server_history(delayed, client_id='android')
        assert [(m.message_id, m.system_instruction) for m in delayed.messages][-2:] == [
            ('later', None), ('dice', 'random_event'),
        ]

        async def capture_agent_input(_turn, *, messages, **kwargs):
            assert [row['message_id'] for row in messages][-2:] == ['later', 'dice']
            assert messages[-1]['system_instruction'] == 'random_event'
            return dict(bubble_count=0, envelope='{"bubbles":[]}', tool_trace=[], input_message_ids=['dice'])

        monkeypatch.setattr(autonomous_prompt_skills, 'run_skill_turn', capture_agent_input)
        delayed.memory_enabled = False
        await autonomous_service.prepare_autonomous_request(
            delayed, {}, profile='', environment='', image_urls=[],
        )

    asyncio.run(scenario())


@pytest.mark.parametrize('phase', ['burst', 'generating', 'persisted'])
@pytest.mark.parametrize('third_message', [False, True])
def test_comment_then_at_only_delivers_addressed_character(database, monkeypatch, phase, third_message):
    from Backend.routes import auth
    from Backend import background_jobs
    from Backend.chat_modules import state, normal_nonstream
    from Backend.chat_modules.service_impl import chat_request_helpers
    async def noop(*args, **kwargs): pass
    async def verify(_): return 'alice'
    async def authenticated(req, client, token, model):
        return dict(active_model={'model_name': 'synthetic'}, request_tokens=0, client_id=client,
                    character_id=req.character_id, username=req.username, effective_username=req.username)
    for name, module in list(sys.modules.items()):
        if not name.startswith('Backend') or module is None:
            continue
        if hasattr(module, 'get_database'):
            monkeypatch.setattr(module, 'get_database', lambda: database)
        if hasattr(module, 'save_chat_debug_log'):
            monkeypatch.setattr(module, 'save_chat_debug_log', noop)
    monkeypatch.setattr(auth, 'auth_token_verify', verify)
    monkeypatch.setattr(service, 'resolve_auth_and_quota', authenticated)
    monkeypatch.setattr(service, '_is_new_contact_opening', noop)
    async def context(*a, **kw): return '测试用户'
    monkeypatch.setattr(service, 'build_user_context', context)
    for module in (service, state, normal_nonstream, chat_request_helpers):
        monkeypatch.setattr(module, 'is_generation_current', lambda *a, **kw: True)
    monkeypatch.setattr(service.generation_locker, 'release', noop)
    monkeypatch.setattr(service.manager, 'broadcast_to_user', noop)
    monkeypatch.setattr(service.manager, 'broadcast_sync', noop)
    monkeypatch.setattr(service.manager, 'is_active_chat', lambda *a, **kw: True)
    monkeypatch.setattr(background_jobs, 'create_tracked_task', lambda coro, **kw: asyncio.create_task(coro))

    async def scenario():
        entered, cancelled = asyncio.Event(), asyncio.Event()
        attempts = []
        raw_replies, receipts = [], []
        if phase == 'persisted':
            from Backend.chat_modules.normal_delivery import NormalDeliverySession
            original_release = NormalDeliverySession.release
            async def release(session, event, req, **kwargs):
                if req._normal_reply_revision == 1:
                    entered.set()
                    try:
                        await asyncio.Event().wait()
                    finally:
                        cancelled.set()
                return await original_release(session, event, req, **kwargs)
            monkeypatch.setattr(NormalDeliverySession, 'release', release)
        async def runner(prompt, model, tools, **kwargs):
            task = json.loads(prompt)
            attempts.append(task)
            if phase == 'generating' and len(attempts) == 1:
                entered.set()
                try:
                    await asyncio.Event().wait()
                finally:
                    cancelled.set()
            await tools['load_chat_skill'].callback({'name': 'instant_messaging'})
            await tools['read_character_reference'].callback({'query': '角色名称'})
            value = model_result('我来评价这条评论。')
            data = json.loads(value['final_response'])
            data['reply_language']['language'] = 'Chinese'
            from Backend.chat_modules.autonomous_scene_state import FIELDS
            data['scene_patch'] = {'reset': False, 'changes': {
                field: {'value': None, 'source_message_ids': [task['latest_user_message']['message_id']]}
                for field in FIELDS}}
            raw = json.dumps(data, ensure_ascii=False)
            raw_replies.append(raw)
            # These are ordinary chat batches, so the compliant turn selects the
            # conversation path and finishes the remaining serial reads.
            await read_expression_contract(tools)
            return {**value, 'final_response': raw}
        monkeypatch.setattr(harness_runtime, 'run_harness_turn', runner)
        def req(text, mid):
            return ChatRequest(username='alice', character_id='twilight', conversation_id='c1',
                mode='normal', memory_enabled=True, messages=[ChatMessage(role='user', content=text,
                message_id=mid, timestamp=2000)])
        async def send(text, mid):
            started_at = time.monotonic()
            response = await asyncio.wait_for(live_turn.normal_live_response(req(text, mid), 'android', 'test', {},
                                      use_json=False, handler=service.handle_chat_request), 1)
            iterator = response.body_iterator
            ack = json.loads((await asyncio.wait_for(anext(iterator), .2))[6:])
            assert ack['client_message_id'] == mid and ack['type'] == 'accepted'
            receipts.append({'message_id': mid, 'elapsed_ms': round((time.monotonic()-started_at)*1000, 2),
                             'event': ack})
            with sqlite3.connect(database.db_path) as conn:
                assert conn.execute('SELECT count(*) FROM messages WHERE message_id=?', (mid,)).fetchone()[0] == 1
            return iterator, ack
        first, ack1 = await send('我觉得这条评论很有意思', 'comment')
        if phase != 'burst':
            await asyncio.wait_for(entered.wait(), 4)
        second, ack2 = await send('@碧琪', 'at')
        assert ack1['job_id'] == ack2['job_id']
        extra = []
        if third_message:
            third, ack3 = await send('请谈谈你的看法', 'detail')
            assert ack3['job_id'] == ack1['job_id']
            extra.append(third)
        async def drain(iterator):
            return ''.join([packet async for packet in iterator])
        streams = await asyncio.wait_for(asyncio.gather(drain(first), drain(second), *map(drain, extra)), 8)
        for stream in streams:
            events = [json.loads(line[6:]) for line in stream.splitlines()
                      if line.startswith('data: ') and line != 'data: [DONE]']
            assert not any(e.get('type') == 'error' for e in events), events
            visible = [e for e in events if e.get('type') == 'assistant_paragraph']
            assert visible and all(e['speaker_character_id'] == 'pinkie' for e in visible)
        batch = attempts[-1]['current_user_batch']
        assert {m['message_id'] for m in batch} >= {'comment', 'at'}
        assert cancelled.is_set() == (phase != 'burst')
        with sqlite3.connect(database.db_path) as conn:
            rows = conn.execute("SELECT speaker_character_id FROM messages WHERE role='assistant' "
                                "AND deleted_at IS NULL AND COALESCE(is_hidden,0)=0").fetchall()
            assert rows and all(row[0] == 'pinkie' for row in rows)
        output = os.environ.get('PONYCHAT_BATCH_ARTIFACT_DIR')
        if output:
            target = Path(output)
            target.mkdir(parents=True, exist_ok=True)
            (target / f'{phase}-third-{third_message}.json').write_text(json.dumps({
                'model': 'synthetic - not a real role model response', 'phase': phase,
                'third_message': third_message, 'receipts': receipts,
                'merged_user_batch': batch, 'raw_model_replies': raw_replies,
                'response_streams': streams, 'visible_database_speakers': rows},
                ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    asyncio.run(scenario())
