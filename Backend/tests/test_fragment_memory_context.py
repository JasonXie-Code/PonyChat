"""Normal-turn selection bounds, time weighting and evidence isolation."""
from datetime import datetime, timedelta
import sqlite3

from test_unified_agent_memory import db, store, stage, commit, jobs
from unified_memory_test.agent_memory.fragment_context import build_fragment_context

NOW = datetime.fromisoformat('2026-10-02T12:00:00+08:00')


def add(db, name, *, age=0, importance=5, category='fact', status='active'):
    s = store(db)
    row = stage(s, content='我记得' + name, category=category, importance=importance, status=status,
                certainty='inferred' if category == 'understanding' else 'explicit')
    commit(s)
    with sqlite3.connect(db) as conn:
        conn.execute('UPDATE agent_memory_versions SET created_at=? WHERE entry_id=?',
                     ((NOW - timedelta(days=age)).isoformat(), row['entry_id']))
    return row['entry_id']


def test_episode_flood_cannot_displace_inner_memory_or_active_commitments(db):
    old = {add(db, str(i), age=100+i, importance=8) for i in range(15)}
    recent = [add(db, '近期' + str(i), age=i, importance=6, category='episode') for i in range(30)]
    self_thread = add(db, '我还想补完地图', age=100, category='self_thread')
    understanding = [add(db, f'相处感受{i}', age=i, category='understanding') for i in range(12)]
    commitment = add(db, '下次一起采茶', age=100, category='commitment', status='planned')
    add(db, '已经取消的事', importance=10, category='commitment', status='cancelled')
    add(db, '台词不要加引号', importance=10, category='preference')
    ctx = build_fragment_context(store(db), now=NOW)
    assert [r['entry_id'] for r in ctx['recent_episodes']] == recent[:14]
    assert len(ctx['core_anchors']) == 10
    assert {r['entry_id'] for r in ctx['core_anchors']} <= old
    assert {r['entry_id'] for r in ctx['inner_mind']} == {self_thread, *understanding[:9]}
    assert [r['entry_id'] for r in ctx['active_commitments']] == [commitment]
    assert all(r['created_at'] and r['occurred_at'] and r['source_ref'] for r in ctx['recent_episodes'])
    assert ctx['recent_episodes'][0]['created_at'] == NOW.isoformat()


def test_age_and_importance_both_affect_extra_order(db):
    fresh8 = add(db, '较新八分', age=35, importance=8)
    fresh10 = add(db, '较新十分', age=35, importance=10)
    old10 = add(db, '很旧十分', age=400, importance=10)
    add(db, '七分不入额外', age=31, importance=7)
    for i in range(30):
        add(db, '近期' + str(i), age=i)
    rows = build_fragment_context(store(db), now=NOW)['core_anchors']
    assert [r['entry_id'] for r in rows] == [fresh10, fresh8, old10]


def test_all_fragments_not_only_first_five_hundred(db):
    s = store(db)
    first = stage(s, content='我记得很早的重要约定', importance=10)
    commit(s)
    # Copy valid evidence to create a large history without model/service startup.
    with sqlite3.connect(db) as conn:
        conn.execute('UPDATE agent_memory_versions SET created_at=?', ((NOW-timedelta(days=600)).isoformat(),))
        for i in range(510):
            mid = f'bulk-{i}'
            conn.execute("INSERT INTO agent_memory_heads(entry_id,username,character_id,epoch,version) VALUES(?,'alice','twilight',0,1)", (mid,))
            conn.execute('''INSERT INTO agent_memory_versions SELECT ?,1,kind,category,status,certainty,content,
                source_message_ids,evidence_json,occurred_at,?,origin_conversation_id,scope_conversation_id,
                period,period_hash,2 FROM agent_memory_versions WHERE entry_id=?''',
                (mid, (NOW-timedelta(hours=i)).isoformat(), first['entry_id']))
    assert [r['entry_id'] for r in build_fragment_context(store(db), now=NOW)['core_anchors']] == [first['entry_id']]


def test_scope_validity_effective_score_and_unknown_event_time(db):
    target = add(db, '八分候选', age=100, importance=7)
    add(db, '撤回', status='retracted', importance=10)
    s = store(db)
    stage(s, kind='current_scene', content='我在门口')
    commit(s)
    for i in range(30):
        add(db, '近期' + str(i), age=i)
    with sqlite3.connect(db) as conn:
        conn.execute("INSERT INTO agent_memory_importance_reviews VALUES(?,1,8,'review','test','digest',?)", (target, NOW.isoformat()))
        conn.execute("UPDATE agent_memory_versions SET occurred_at='' WHERE entry_id=?", (target,))
    ctx = build_fragment_context(store(db, conversation_id='c2'), now=NOW)
    assert ctx['core_anchors'][0]['importance'] == 8
    assert ctx['core_anchors'][0]['occurred_at'] is None
    jobs.configure(db, 'bob', 'twilight', True)
    assert build_fragment_context(store(db, username='bob', sources=[]), now=NOW)['recent_episodes'] == []
    with sqlite3.connect(db) as conn:
        conn.execute('UPDATE messages SET is_hidden=1')
    ctx = build_fragment_context(store(db), now=NOW)
    assert ctx['recent_episodes'] == ctx['core_anchors'] == []


def test_disabled_and_reset(db):
    s = store(db)
    jobs.configure(db, 'alice', 'twilight', False)
    assert build_fragment_context(s, now=NOW) is None
    jobs.configure(db, 'alice', 'twilight', True)
    with sqlite3.connect(db) as conn:
        conn.execute("UPDATE agent_memory_state SET epoch=epoch+1 WHERE username='alice'")
    assert build_fragment_context(s, now=NOW) is None


def test_fragments_reach_normal_prompt_and_survive_degraded_delivery(db):
    from test_autonomous_normal import normal, run, model_result

    add(db, '对方喜欢绿茶', importance=8)
    fragments = build_fragment_context(store(db), now=NOW)
    observed = []

    async def runner(prompt, config, tools, **options):
        import json
        data = json.loads(prompt)
        observed.append(data['memory_fragments'])
        assert normal._degraded_prompt_data(data)['memory_fragments'] == fragments
        return model_result()

    run(normal.run_autonomous_turn(
        messages=[{'role': 'user', 'content': '你好', 'message_id': 'u1'}],
        character_profile='温和', environment='', model_config={},
        memory_fragments=fragments, harness_runner=runner))
    assert observed == [fragments]


@pytest.mark.parametrize(('user_text', 'memory_phrase'), [
    ('傍晚散步又走回碧水湖边了，水面起风挺凉快的。', '碧水湖'),
    ('今天清理衣柜，又翻到那条旧围巾了。', '旧围巾'),
    ('楼下桂花开了，想出门走一走。', None),
])
def test_fast_path_gate_uses_authorized_older_memories(db, user_text, memory_phrase):
    from Backend.chat_modules.fast_path_router import pre_escalation_reason
    from test_autonomous_normal import normal, run

    add(db, '我和用户在碧水湖一起划小木船，船桨溅起的水花把我们逗笑了。', category='episode', age=300)
    add(db, '我陪用户去集市买过一条浅灰色针织旧围巾。', category='episode', age=240)
    context = run(normal._continuity_context(store(db), user_text, []))
    reason = pre_escalation_reason(context, user_text, delivery={})
    if memory_phrase is None:
        assert not context['continuity_memory_matches'] and not context['continuity_history_matches']
        assert reason is None
    else:
        assert any(memory_phrase in row['content'] for row in context['continuity_memory_matches'])
        assert reason == 'memory_hit'
