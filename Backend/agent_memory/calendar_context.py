"""Inject calendar summaries every normal turn, with original evidence validation."""
from contextlib import closing
from datetime import datetime, timedelta
import json

from . import evidence
from ..chat_modules.memory_content import contains_expression_directive
from .schema import connect


ACTIVE_LIMITS = {'daily': 5, 'weekly': 4}


def build_calendar_context(store, *, now=None):
    now = now or datetime.now(evidence.LOCAL)
    today = now.astimezone(evidence.LOCAL).date()
    first_day = (today - timedelta(days=13)).isoformat()
    iso = today.isocalendar()
    this_week = f'{iso.year:04d}-W{iso.week:02d}'
    months = [f'{today.year:04d}-{month:02d}' for month in range(1, today.month + 1)]
    now_ms = int(now.timestamp() * 1000)
    result = {"as_of": now.astimezone(evidence.LOCAL).isoformat(), "timezone": "Asia/Shanghai",
              "week_starts_on": "Monday",
              "daily": [], "weekly": [], "monthly": [], "annual": []}
    with closing(connect(store.path)) as conn:
        # One read snapshot for heads, reset generation, raw evidence and period hashes.
        conn.execute('BEGIN')
        state = conn.execute('SELECT epoch,enabled FROM agent_memory_state WHERE username=? AND character_id=?',
                             (store.username, store.character_id)).fetchone()
        if not state or state['epoch'] != store.epoch or not state['enabled']:
            return None
        rows = conn.execute('''SELECT v.* FROM agent_memory_heads h JOIN agent_memory_versions v
          ON h.entry_id=v.entry_id AND h.version=v.version
          WHERE h.username=? AND h.character_id=? AND h.epoch=? AND v.status NOT IN ('retracted','omitted')
          AND (v.category='annual' OR (v.category='daily' AND v.period BETWEEN ? AND ?)
            OR (v.category='weekly' AND v.period<=?) OR (v.category='monthly' AND v.period BETWEEN ? AND ?))
          ORDER BY v.period DESC,v.version DESC''',
          (store.username, store.character_id, store.epoch, first_day, today.isoformat(), this_week,
           months[0], months[-1]))
        found = {category: {} for category in evidence.LAYERS}
        for row in rows:
            category, period = row['category'], row['period']
            entries = found[category]
            if period in entries or (category in ACTIVE_LIMITS and len(entries) >= ACTIVE_LIMITS[category]):
                continue
            try:
                start, end = evidence.period_bounds(category, period)
                if (start > now_ms or contains_expression_directive(row['content'])
                        or not evidence.valid(conn, store.username, store.character_id, row)):
                    continue
            except (ValueError, TypeError):
                continue
            entries[period] = {
                'period': period, 'status': 'available', 'content': row['content'],
                'entry_id': row['entry_id'], 'version': row['version'],
                'source_ref': f"memory:{row['entry_id']}:{row['version']}",
                'source_message_ids': json.loads(row['source_message_ids']),
                'updated_at': row['created_at'], 'certainty': row['certainty'],
                'in_progress': end > now_ms}
        for category in ('daily', 'weekly', 'annual'):
            result[category] = list(reversed(found[category].values()))
        result['monthly'] = [found['monthly'].get(month, {'period': month, 'status': 'missing'}) for month in months]
    return result
