"""Calendar boundaries and evidence-isolated, untruncated summary injection."""
from datetime import datetime, timedelta
import sqlite3

from test_unified_agent_memory import db, store, stage, commit, jobs
from unified_memory_test.agent_memory.calendar_context import build_calendar_context

NOW = datetime.fromisoformat('2026-09-06T23:00:00+08:00')


def test_active_windows_cross_week_month_and_iso_year_boundaries(db):
    now = datetime.fromisoformat('2027-01-04T12:00:00+08:00')
    for days_ago in (1, 2, 3, 5, 7, 8, 15):
        day = now - timedelta(days=days_ago)
        add_summary(db, 'daily', day.date().isoformat(), day)
    for weeks_ago in (1, 2, 5, 8, 12):
        day = now - timedelta(days=weeks_ago * 7 - 1)
        year, week, _ = day.isocalendar()
        add_summary(db, 'weekly', f'{year}-W{week:02d}', day)
    result = build_calendar_context(store(db), now=now)
    assert [r['period'] for r in result['daily']] == ['2026-12-28', '2026-12-30', '2027-01-01', '2027-01-02', '2027-01-03']
    assert [r['period'] for r in result['weekly']] == ['2026-W46', '2026-W49', '2026-W52', '2026-W53']
    assert [r['period'] for r in result['monthly']] == ['2027-01']


def add_summary(db, category, period, day):
    mid = f'{category}-{period}'
    with sqlite3.connect(db) as conn:
        conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content,timestamp,sequence_number) "
                     "VALUES(?,?,'c1','user','我喜欢散步',?,1)", (mid, mid, int(day.timestamp() * 1000)))
    s = store(db, sources=[mid])
    stage(s, category=category, period=period, source_message_ids=[mid], content='我记得一起散步')
    commit(s)


def test_includes_full_summaries_and_excludes_other_owners_and_stale(db):
    for category, period in [('daily', '2026-09-05'), ('weekly', '2026-W36'),
                             ('monthly', '2026-09'), ('annual', '2026')]:
        s = store(db)
        stage(s, category=category, period=period, content=category + '摘要')
        commit(s)
    with sqlite3.connect(db) as conn:
        conn.execute("UPDATE agent_memory_versions SET content=? WHERE category='annual'", ('年度摘要' * 300,))
    ctx = build_calendar_context(store(db), now=NOW)
    assert [r['content'] for r in ctx['daily']] == ['daily摘要']
    assert len(ctx['annual'][0]['content']) > 1000
    assert ctx['monthly'][-1]['in_progress']
    assert ctx['annual'][0]['source_ref'].startswith('memory:')
    jobs.configure(db, 'bob', 'twilight', True)
    assert build_calendar_context(store(db, username='bob', sources=[]), now=NOW)['annual'] == []
    with sqlite3.connect(db) as conn:
        conn.execute('UPDATE messages SET is_hidden=1')
    ctx = build_calendar_context(store(db, sources=[]), now=NOW)
    assert ctx['annual'] == ctx['daily'] == []


def test_disabled_and_reset_do_not_leak_context(db):
    s = store(db)
    jobs.configure(db, 'alice', 'twilight', False)
    assert build_calendar_context(s, now=NOW) is None
    jobs.configure(db, 'alice', 'twilight', True)
    with sqlite3.connect(db) as conn:
        conn.execute("UPDATE agent_memory_state SET epoch=epoch+1 WHERE username='alice'")
    assert build_calendar_context(s, now=NOW) is None


def test_all_existing_years_are_included(db):
    for year in (2022, 2023, 2024, 2025):
        mid = f'year-{year}'
        timestamp = int(datetime.fromisoformat(f'{year}-05-01T12:00:00+08:00').timestamp()*1000)
        with sqlite3.connect(db) as conn:
            conn.execute("INSERT INTO messages(id,message_id,conversation_id,role,content,timestamp,sequence_number) VALUES(?,?,'c1','user',?,?,1)",
                         (mid, mid, f'{year}年一起看书', timestamp))
        s = store(db, sources=[mid])
        stage(s, category='annual', period=str(year), source_message_ids=[mid], content=f'{year}年度摘要')
        commit(s)
    assert [row['period'] for row in build_calendar_context(store(db), now=NOW)['annual']] == ['2022', '2023', '2024', '2025']
