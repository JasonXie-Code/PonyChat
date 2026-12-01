"""Delivery/state separation, durable retries and per-conversation ordering."""
import asyncio
import json
import sqlite3

import pytest
from fastapi.responses import StreamingResponse

from Backend.agent_memory import jobs
from Backend.agent_memory.store import AgentMemoryStore
from Backend.chat_modules import post_reply_state as queue
from Backend.chat_modules import post_reply_state_worker as worker
from Backend.chat_modules.autonomous_transaction import install_memory_transaction
from Backend.chat_modules.autonomous_scene_state import FIELDS, load_scene
from test_autonomous_upgrade_integration import database, request, save
from test_autonomous_normal import model_result
from Backend.chat_modules import autonomous_normal as normal
from test_agent_parity import business


def test_state_json_fence_is_accepted_but_prose_is_rejected():
    data = state_result()
    assert worker.parse_state_response('```json\n' + json.dumps(data) + '\n```') == data
    assert worker.parse_state_response(json.dumps(data)) == data
    with pytest.raises(ValueError, match='完整JSON'):
        worker.parse_state_response('说明文字：' + json.dumps(data))


@pytest.fixture(autouse=True)
def isolated_progress(monkeypatch, tmp_path):
    monkeypatch.setenv('PONYCHAT_AGENT_STATUS_DB_PATH', str(tmp_path / 'progress.sqlite'))


def enqueue(database, content='请记住我喜欢绿茶', *, mode='instant_messaging', emotional_state=None):
    jobs.configure(database.db_path, 'alice', 'twilight', True)
    store = AgentMemoryStore(database.db_path, username='alice', character_id='twilight',
                            conversation_id='c1', allowed_sources=['m1'])
    req = request()
    req._post_reply_state_payload = {'messages': [{'role': 'user', 'message_id': 'm1',
        'content': content}], 'profile': '暮光是独角兽',
        'interaction_mode': mode, 'required_memory_ids': ['m1'],
        'emotional_state': emotional_state}
    install_memory_transaction(req, store)
    assert asyncio.run(save(database, req))
    return req, store


def state_result():
    return {'scene_patch': {'reset': False, 'changes': {
        key: {'value': None, 'source_message_ids': ['m1']} for key in FIELDS}},
        'memories': [{'content': '我记得对方喜欢绿茶', 'source_message_ids': ['m1'],
                      'category': 'preference', 'importance': 5, 'occurred_at': None}],
        'followup_decision': {'enabled': False, 'reason': '本轮已经答完，没有需要主动补充的新消息。'}}


def test_front_reply_needs_no_scene_or_followup_and_no_memory_write_tools():
    req = request()
    req._defer_reply_state = True
    b = business(req, enabled=False)
    calls = []
    async def runner(prompt, config, tools, **kwargs):
        calls.append(json.loads(prompt))
        assert 'stage_memory' not in tools
        result = model_result('先把这句话交付。')
        data = json.loads(result['final_response'])
        data.pop('followup_decision')
        # Even invalid state metadata must not cause visible-text regeneration.
        data['scene_patch'] = 'not a scene patch'
        return {**result, 'final_response': json.dumps(data)}
    result = asyncio.run(normal.run_autonomous_turn(messages=[{'role':'user','content':'你好','message_id':'m1'}],
        character_profile='温和', environment='', model_config={}, scene_state={'revision':0,'fields':{}},
        business_tools=b, defer_state=True, harness_runner=runner))
    assert len(calls) == 1 and result['output_format_repairs'] == 0
    assert result['scene_patch'] is None and '先把这句话交付' in result['envelope']
    assert 'followup_contract' not in calls[0]


def test_reply_commits_before_any_state_model_and_retries_do_not_rewrite(database):
    req, store = enqueue(database)
    assert load_scene(store)['revision'] == 0
    with sqlite3.connect(database.db_path) as conn:
        assert conn.execute("SELECT content FROM messages WHERE message_id='a1'").fetchone()[0] == '记住了'
        assert conn.execute('SELECT count(*) FROM agent_memory_heads').fetchone()[0] == 0
    calls = []
    async def runner(prompt, *args, **kwargs):
        data = json.loads(prompt)
        calls.append(data)
        assert data['delivered_reply'][0]['content'] == '记住了'
        assert data['phase'] == 'post_reply_state'
        if len(calls) == 1:
            invalid = state_result()
            invalid['memories'][0]['content'] = '用户喜欢绿茶'
            return {'finish_reason':'completed','final_response':json.dumps(invalid)}
        assert '第一人称' in data['validation_feedback']
        return {'finish_reason':'completed','final_response':json.dumps(state_result())}
    async def process(path, job):
        await worker.process(path, job, harness_runner=runner, model_config={})
    queue.activate(database.db_path, req._post_reply_job_id)
    asyncio.run(queue.drain(database.db_path, 'alice', 'c1', processor=process))
    assert len(calls) == 2 and load_scene(store)['revision'] == 1
    with sqlite3.connect(database.db_path) as conn:
        assert conn.execute("SELECT count(*) FROM messages WHERE role='assistant'").fetchone()[0] == 1
        assert conn.execute("SELECT content FROM messages WHERE message_id='a1'").fetchone()[0] == '记住了'
        assert conn.execute('SELECT status,attempts FROM normal_post_reply_jobs').fetchone() == ('done', 2)
        assert conn.execute('SELECT count(*) FROM agent_memory_heads').fetchone()[0] == 1
    asyncio.run(queue.drain(database.db_path, 'alice', 'c1', processor=process))
    assert len(calls) == 2  # Idempotent after restart/retry.


@pytest.mark.parametrize('unresolved', [True, False, 'false'])
def test_async_worker_saves_only_valid_emotion_for_a_reply_without_foreground_state(database, unresolved):
    from Backend.chat_modules.autonomous_service import load_recent_emotional_carryover

    req, _ = enqueue(database)
    assert load_recent_emotional_carryover(database.db_path, 'alice', 'twilight', 'c1') is None
    job = queue.pending(database.db_path)[0]
    queue.activate(database.db_path, req._post_reply_job_id)
    emotion = {'emotion': '有些失落', 'inner_stance': '想留一点空间', 'unresolved': unresolved}

    async def runner(prompt, *args, **kwargs):
        data = json.loads(prompt)
        assert 'turn_emotional_state' not in data
        schema = data['output_json_schema']
        emotional_state_schema = schema['properties']['emotional_state']
        assert 'emotional_state' not in schema['required']
        assert emotional_state_schema['properties']['unresolved']['type'] == 'boolean'
        assert '可另加 emotional_state' in kwargs['system_prompt']
        return {'finish_reason': 'completed',
                'final_response': json.dumps({**state_result(), 'emotional_state': emotion})}

    async def process(path, job):
        await worker.process(path, job, harness_runner=runner, model_config={'harness_provider': 'local-openai'})

    asyncio.run(queue.drain(database.db_path, 'alice', 'c1', processor=process))
    stored = load_recent_emotional_carryover(
        database.db_path, 'alice', 'twilight', 'c1', now_ms=job['created_ms'] + 60_000)
    if isinstance(unresolved, bool):
        assert {key: stored[key] for key in emotion} == emotion
        assert stored['updated_at_ms'] == job['created_ms']
        assert stored['minutes_ago'] == 1
    else:
        assert stored is None
    with sqlite3.connect(database.db_path) as conn:
        assert conn.execute('SELECT status,attempts FROM normal_post_reply_jobs').fetchone() == ('done', 1)
        assert conn.execute('SELECT count(*) FROM agent_memory_heads').fetchone()[0] == 1


def test_background_emotional_state_downgrades_calm_unresolved():
    calm = worker._background_emotional_state(
        {'emotion': 'calm, warm, quietly content', 'inner_stance': '', 'unresolved': True}, 1000
    )
    assert calm == {'emotion': 'calm, warm, quietly content', 'inner_stance': '', 'unresolved': False, 'updated_at_ms': 1000}
    hurt = worker._background_emotional_state(
        {'emotion': '有些失落，还没缓过来', 'inner_stance': '', 'unresolved': True}, 2000
    )
    assert hurt['unresolved'] is True
    explicit_false = worker._background_emotional_state(
        {'emotion': '有些失落', 'inner_stance': '', 'unresolved': False}, 3000
    )
    assert explicit_false['unresolved'] is False


@pytest.mark.parametrize('foreground', [True, False])
def test_background_emotion_keeps_foreground_and_newer_state(database, foreground):
    from Backend.chat_modules.autonomous_service import load_recent_emotional_carryover, save_recent_emotional_carryover

    existing = {'emotion': '已经释怀', 'inner_stance': '', 'unresolved': False}
    req, _ = enqueue(database, emotional_state=existing if foreground else None)
    queue.activate(database.db_path, req._post_reply_job_id)
    job = queue.pending(database.db_path)[0]
    if not foreground:
        assert save_recent_emotional_carryover(database.db_path, 'alice', 'twilight', 'c1', existing,
                                              now_ms=job['created_ms'] + 1)

    async def runner(prompt, *args, **kwargs):
        data = json.loads(prompt)
        if foreground:
            assert data['turn_emotional_state'] == existing
            assert 'emotional_state' not in data['output_json_schema']['properties']
        return {'finish_reason': 'completed', 'final_response': json.dumps({
            **state_result(), 'emotional_state': {'emotion': '还在介意', 'inner_stance': '', 'unresolved': True},
        })}

    asyncio.run(worker.process(database.db_path, job, harness_runner=runner,
                              model_config={'harness_provider': 'local-openai'}))
    stored = load_recent_emotional_carryover(database.db_path, 'alice', 'twilight', 'c1')
    assert {key: stored[key] for key in existing} == existing
    assert not queue.pending(database.db_path)


def test_state_model_receives_explicit_relative_position_dependencies(database, monkeypatch):
    from Backend.chat_modules import autonomous_scene_state as scene
    req, _ = enqueue(database)
    queue.activate(database.db_path, req._post_reply_job_id)
    snapshot = {'revision': 0, 'fields': {
        'user_position': {'value': '坐在角色旁边', 'source_message_ids': ['m1']},
        'character_position': {'value': '坐在沙发上', 'source_message_ids': ['m1']}}}
    monkeypatch.setattr(scene, 'load_scene', lambda store: snapshot)
    async def runner(prompt, *args, **kwargs):
        data = json.loads(prompt)
        assert data['position_dependencies'] == [{
            'changed_field': 'character_position', 'recheck_field': 'user_position',
            'include_recheck_field_when_changed': True, 'must_not_invent_movement': True,
            'preserve_value': '坐在角色旁边'}]
        return {'finish_reason': 'completed', 'final_response': json.dumps(state_result())}
    asyncio.run(worker.process(database.db_path, queue.pending(database.db_path)[0],
                              harness_runner=runner, model_config={}))
    assert queue.pending(database.db_path) == []


@pytest.mark.parametrize('edited_reply', [False, True])
def test_delivery_retimes_reply_evidence_without_accepting_edits(database, monkeypatch, edited_reply):
    from Backend import config
    from Backend.chat_modules.normal_delivery import NormalDeliverySession

    req, store = enqueue(database, mode='virtual_roleplay')
    monkeypatch.setattr(config, 'DB_PATH', database.db_path)
    launched = []
    monkeypatch.setattr(queue, 'launch', lambda *args: launched.append(args))

    async def scenario():
        session = NormalDeliverySession()
        req._normal_delivery_session = session
        session.register(req, ['a1'], database.db_path)

        async def notify(*args):
            pass

        monkeypatch.setattr(session, 'notify', notify)
        await queue.finish_delivery(req)
        assert not launched
        assert queue.pending(database.db_path)[0]['status'] == 'waiting_delivery'
        if edited_reply:
            with sqlite3.connect(database.db_path) as conn:
                conn.execute("UPDATE messages SET content='编辑过的回复' WHERE message_id='a1'")
        event = {'type': 'assistant_paragraph', 'id': 'a1'}
        await session.release(event, req, delay_seconds=0, display_at_ms=123456)
        assert event['timestamp'] == 123456
        await session.finish()
        assert len(launched) == 1
        assert queue.pending(database.db_path)[0]['status'] == 'pending'

        async def runner(*args, **kwargs):
            assert not edited_reply
            return {'finish_reason': 'completed', 'final_response': json.dumps(state_result())}

        await worker.process(database.db_path, queue.pending(database.db_path)[0],
                             harness_runner=runner, model_config={})

    asyncio.run(scenario())
    assert load_scene(store)['fields'].get('interaction_mode', {}).get('value') == (
        None if edited_reply else 'virtual_roleplay')
    with sqlite3.connect(database.db_path) as conn:
        assert conn.execute('SELECT status FROM normal_post_reply_jobs').fetchone()[0] == (
            'cancelled' if edited_reply else 'done')


@pytest.mark.parametrize('certainty', ['explicit', 'observed', 'inferred'])
def test_understanding_is_conservatively_inferred_without_model_retry(database, certainty):
    req, _ = enqueue(database)
    queue.activate(database.db_path, req._post_reply_job_id)
    calls = []
    async def runner(*args, **kwargs):
        calls.append(1)
        assert kwargs['max_tokens'] == 8192
        data = state_result()
        data['memories'].append({'content': '我觉得对方可能喜欢清淡的饮品',
            'source_message_ids': ['m1'], 'category': 'understanding', 'certainty': certainty, 'importance': 6})
        return {'finish_reason': 'completed', 'final_response': json.dumps(data)}
    async def process(path, job):
        await worker.process(path, job, harness_runner=runner, model_config={})
    asyncio.run(queue.drain(database.db_path, 'alice', 'c1', processor=process))
    with sqlite3.connect(database.db_path) as conn:
        assert conn.execute("SELECT certainty FROM agent_memory_versions WHERE category='understanding'").fetchone()[0] == 'inferred'
        assert conn.execute('SELECT status,attempts FROM normal_post_reply_jobs').fetchone() == ('done', 1)
    assert len(calls) == 1


def test_post_reply_filters_expression_and_trivial_actions_while_committing_scene(database):
    from Backend.chat_modules.autonomous_normal import _explicit_memory_request

    assert not _explicit_memory_request('请记住，回复不要加引号')
    assert _explicit_memory_request('请记住我喜欢绿茶，回复不要加引号')
    req, store = enqueue(database)
    queue.activate(database.db_path, req._post_reply_job_id)

    async def runner(prompt, *args, **options):
        assert 'personal_preferences' in options['system_prompt']
        reply_id = json.loads(prompt)['delivered_reply'][0]['message_id']
        data = state_result()
        for content, category, importance in (
            ('我被要求重写那一段，台词不要加引号', 'preference', 10),
            ('我挪了一下杯子', 'episode', 4),
            ('角色把杯子移到窗边', 'activity', 9),
            ('我还想接着照看刚救回来的小鸟', 'self_thread', 8),
        ):
            data['memories'].append({'content': content, 'category': category, 'importance': importance,
                                     'source_message_ids': [reply_id],
                                     'certainty': 'observed', 'occurred_at': None})
        return {'finish_reason': 'completed', 'final_response': json.dumps(data)}

    asyncio.run(worker.process(database.db_path, queue.pending(database.db_path)[0],
                               harness_runner=runner, model_config={}))
    assert {r['category'] for r in store.list(kind='fact')} == {'preference', 'self_thread'}
    assert load_scene(store)['revision'] == 1


def test_legacy_expression_only_job_does_not_create_inferred_memory(database):
    req, store = enqueue(database, content='请记住，回复不要加引号')
    queue.activate(database.db_path, req._post_reply_job_id)

    async def runner(prompt, *args, **options):
        assert json.loads(prompt)['required_memory_ids'] == []
        data = state_result()
        data['memories'][0].update(content='我觉得对方对细节特别认真', category='understanding', importance=9)
        return {'finish_reason': 'completed', 'final_response': json.dumps(data)}

    asyncio.run(worker.process(database.db_path, queue.pending(database.db_path)[0],
                               harness_runner=runner, model_config={}))
    assert not store.list(kind='fact')
    assert load_scene(store)['revision'] == 1


def test_state_progress_is_separate_from_waiting_foreground(database):
    from Backend.chat_modules import agent_logging, agent_status
    req, _ = enqueue(database)
    queue.activate(database.db_path, req._post_reply_job_id)
    @agent_logging.logged_harness
    async def runner(*args, **kwargs):
        current = agent_status.read_all('alice', 'twilight', 'normal')
        assert {r['phase'] for r in current} == {'foreground', 'background_memory'}
        return {'finish_reason': 'completed', 'final_response': json.dumps(state_result()), 'llm_api_calls': 1}
    async def scenario():
        async with agent_logging.log_scope('alice', 'twilight', 'normal',
                params={'trace_id': 'front', 'conversation_id': 'c1'}):
            await worker.process(database.db_path, queue.pending(database.db_path)[0],
                                 harness_runner=runner, model_config={})
            rows = agent_status.read_all('alice', 'twilight', 'normal')
            front = next(r for r in rows if r['phase'] == 'foreground')
            back = next(r for r in rows if r['phase'] == 'background_memory')
            assert front['status'] == 'running' and front['model_calls'] == 0
            assert back['status'] == 'success' and back['model_calls'] == 1
    asyncio.run(scenario())


@pytest.mark.parametrize('change', ["UPDATE messages SET is_hidden=1 WHERE message_id='m1'",
    "UPDATE messages SET content='编辑过的文本' WHERE message_id='a1'",
    "UPDATE agent_memory_state SET epoch=epoch+1"])
def test_deleted_edited_or_reset_evidence_cancels_state_job(database, change):
    req, _ = enqueue(database)
    with sqlite3.connect(database.db_path) as conn:
        conn.execute(change)
    async def runner(*args, **kwargs):
        pytest.fail('stale evidence must not reach model')
    queue.activate(database.db_path, req._post_reply_job_id)
    job = queue.pending(database.db_path)[0]
    asyncio.run(worker.process(database.db_path, job, harness_runner=runner, model_config={}))
    assert queue.pending(database.db_path) == []


def test_failed_state_is_bounded_and_does_not_hold_the_background_queue(database):
    req, _ = enqueue(database)
    first = req._post_reply_job_id
    queue.activate(database.db_path, first)
    with sqlite3.connect(database.db_path) as conn:
        conn.execute("INSERT INTO normal_post_reply_jobs "
                     "(id,username,character_id,conversation_id,payload,status,created_ms,updated_ms) "
                     "VALUES('later','alice','twilight','c1','{}','pending',?,?)", (2**62, 2**62))
    calls = []
    async def process(path, job):
        calls.append(job['id'])
        if job['id'] == first:
            raise ValueError('invalid state')
        queue.mark(path, job['id'], 'done')
    async def scenario():
        await queue.drain(database.db_path, 'alice', 'c1', processor=process)
        await queue.drain(database.db_path, 'alice', 'c1', processor=process)
    asyncio.run(scenario())
    assert calls == [first, first, first, 'later']
    assert not queue.pending(database.db_path)
    with sqlite3.connect(database.db_path) as conn:
        assert conn.execute('SELECT status,attempts,last_error,payload FROM normal_post_reply_jobs WHERE id=?',
                            (first,)).fetchone() == ('exhausted', 3, 'invalid state', '{}')
        assert conn.execute("SELECT count(*) FROM messages WHERE message_id='a1'").fetchone()[0] == 1


@pytest.mark.parametrize('cancel', [False, True])
def test_post_commit_exception_cannot_resurrect_completed_job(database, cancel):
    req, _ = enqueue(database)
    queue.activate(database.db_path, req._post_reply_job_id)
    calls = []
    async def committed(path, job):
        calls.append(job['id'])
        queue.mark(path, job['id'], 'done')
        if cancel:
            raise asyncio.CancelledError()
        raise RuntimeError('usage bookkeeping failed after commit')
    async def scenario():
        try:
            await queue.drain(database.db_path, 'alice', 'c1', processor=committed)
        except asyncio.CancelledError:
            assert cancel
    asyncio.run(scenario())
    assert len(calls) == 1 and not queue.pending(database.db_path)
    with sqlite3.connect(database.db_path) as conn:
        assert conn.execute('SELECT status,payload,attempts FROM normal_post_reply_jobs').fetchone() == ('done', '{}', 1)


def test_restart_releases_committed_waiting_delivery_jobs(database, monkeypatch):
    req, _ = enqueue(database)
    assert queue.pending(database.db_path)[0]['status'] == 'waiting_delivery'
    launched = []
    monkeypatch.setattr(queue, 'launch', lambda *args: launched.append(args))
    async def scenario():
        task = asyncio.create_task(queue.recovery_loop(database.db_path))
        for _ in range(30):
            if launched: break
            await asyncio.sleep(.01)
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)
    asyncio.run(scenario())
    assert launched and queue.pending(database.db_path)[0]['status'] == 'pending'


@pytest.mark.parametrize('new_input', [False, True])
def test_background_followup_respects_user_message_arriving_during_model(database, new_input):
    req, _ = enqueue(database)
    queue.activate(database.db_path, req._post_reply_job_id)
    async def runner(*args, **kwargs):
        if new_input:
            with sqlite3.connect(database.db_path) as conn:
                conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content,timestamp,sequence_number) "
                    "VALUES('m2','m2','c1','user','继续聊吧',3000,3)")
        data = state_result()
        data['followup_decision'] = {'enabled': True, 'reason': '稍后有新的内容可以补充',
            'summary': '分享新发现的绿茶泡法', 'target_delay_seconds': 120}
        return {'finish_reason': 'completed', 'final_response': json.dumps(data)}
    asyncio.run(worker.process(database.db_path, queue.pending(database.db_path)[0],
                              harness_runner=runner, model_config={}))
    with sqlite3.connect(database.db_path) as conn:
        assert conn.execute('SELECT count(*) FROM scheduled_followups').fetchone()[0] == int(not new_input)
        assert conn.execute('SELECT status FROM normal_post_reply_jobs').fetchone()[0] == 'done'


def test_atomic_state_job_rolls_back_with_reply(database):
    jobs.configure(database.db_path, 'alice', 'twilight', True)
    queue.connect(database.db_path).close()
    store = AgentMemoryStore(database.db_path, username='alice',character_id='twilight',
                            conversation_id='c1',allowed_sources=['m1'])
    req = request()
    req._post_reply_state_payload = {'messages':[],'profile':'test'}
    install_memory_transaction(req, store)
    original = req._autonomous_before_reply_commit
    async def fail(conn):
        await original(conn)
        raise RuntimeError('rollback')
    req._autonomous_before_reply_commit = fail
    assert not asyncio.run(save(database, req))
    assert queue.pending(database.db_path) == []


from test_normal_reply_batch import intake


@pytest.mark.parametrize('use_json', [False, True])
def test_next_reply_completes_while_same_conversation_state_is_running(database, monkeypatch, intake, use_json):
    from Backend.chat_modules import live_turn
    from test_normal_reply_batch import request as chat_request, reply
    queue.connect(database.db_path).close()
    with sqlite3.connect(database.db_path) as conn:
        conn.execute("INSERT INTO normal_post_reply_jobs "
                     "(id,username,character_id,conversation_id,payload,status,created_ms,updated_ms) "
                     "VALUES('transport-state','batch-user','main','scene','{}','waiting_delivery',1,1)")

    async def scenario():
        entered, release = asyncio.Event(), asyncio.Event()
        state_task = None
        async def process(path, job, **kwargs):
            entered.set()
            await release.wait()
            queue.mark(path, job['id'], 'done')
        monkeypatch.setattr(worker, 'process', process)

        async def handler(req, *args, **kwargs):
            message_id = req.messages[-1].message_id
            response = reply(req, message_id)
            if message_id != 'one':
                return response
            req._post_reply_job_id = 'transport-state'

            async def deliver():
                nonlocal state_task
                async for packet in response.body_iterator:
                    yield packet
                state_task = await queue.finish_delivery(req)
            return StreamingResponse(deliver())

        async def respond(message_id, character_id='main'):
            request = chat_request(message_id, message_id)
            request.character_id = character_id
            response = await live_turn.normal_live_response(request, 'android', 'token', {},
                use_json=use_json, handler=handler)
            if use_json:
                return response.body.decode()
            return ''.join([packet async for packet in response.body_iterator])

        try:
            first = await asyncio.wait_for(respond('one'), 2)
            assert 'assistant_paragraph' in first
            await asyncio.wait_for(entered.wait(), 1)
            assert state_task is not None and not state_task.done()
            second = await asyncio.wait_for(respond('two'), 2)
            assert 'assistant_paragraph' in second and 'two' in second
            other = await asyncio.wait_for(respond('other', character_id='other-character'), 2)
            assert 'assistant_paragraph' in other and 'other' in other
            assert not state_task.done()
        finally:
            release.set()
            if state_task is not None:
                await asyncio.wait_for(state_task, 1)

    asyncio.run(scenario())
