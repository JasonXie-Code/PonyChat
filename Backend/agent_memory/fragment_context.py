"""Bounded, evidence-validated fragments supplied on every normal turn."""
from contextlib import closing
from datetime import datetime, timezone
import json

from . import evidence
from ..chat_modules.memory_content import contains_expression_directive, is_character_memory
from .schema import connect
from .store import FRAGMENT_CATEGORIES


def build_fragment_context(store, *, now=None):
    now = now or datetime.now(timezone.utc)
    result = {
        'as_of': now.isoformat(), 'inner_mind': [], 'active_commitments': [],
        'recent_episodes': [], 'core_anchors': [],
        'note': 'inner_mind是角色可修订的印象和自己的生活主线；active_commitments是待履行的约定。'
                '这些记忆只在与本轮相关时影响角色的立场。created_at是保存时间，occurred_at才是事件时间；'
                'null表示未知。旧经历不证明当前状态。',
    }
    with closing(connect(store.path)) as conn:
        conn.execute('BEGIN')
        state = conn.execute('SELECT epoch,enabled FROM agent_memory_state WHERE username=? AND character_id=?',
                             (store.username, store.character_id)).fetchone()
        if not state or state['epoch'] != store.epoch or not state['enabled']:
            return None
        categories = sorted(FRAGMENT_CATEGORIES)
        # No top-500 candidate cap: old high-value fragments remain eligible.
        rows = conn.execute('''SELECT v.*, COALESCE(ir.importance,v.importance) AS effective_importance
            FROM agent_memory_heads h JOIN agent_memory_versions v
              ON h.entry_id=v.entry_id AND h.version=v.version
            LEFT JOIN agent_memory_importance_reviews ir ON ir.entry_id=v.entry_id AND ir.version=v.version
            WHERE h.username=? AND h.character_id=? AND h.epoch=? AND v.kind='fact'
              AND v.status NOT IN ('retracted','cancelled') AND v.scope_conversation_id=''
              AND v.category IN (''' + ','.join('?' for _ in categories) + ') ORDER BY h.id DESC',
            [store.username, store.character_id, store.epoch, *categories])
        candidates = []
        for row in rows:
            if (contains_expression_directive(row['content'])
                    or not evidence.valid(conn, store.username, store.character_id, row)):
                continue
            try:
                saved = datetime.fromisoformat(row['created_at'].replace('Z', '+00:00'))
                if saved.tzinfo is None:
                    saved = saved.replace(tzinfo=timezone.utc)
                saved_timestamp = saved.timestamp()
            except (ValueError, TypeError, AttributeError):
                saved_timestamp = 0
            age_days = max(0, (now.timestamp() - saved_timestamp) / 86400)
            item = {key: row[key] for key in ('entry_id', 'version', 'category', 'status',
                                             'certainty', 'content', 'created_at')}
            item.update(occurred_at=row['occurred_at'] or None,
                        importance=row['effective_importance'],
                        source_message_ids=json.loads(row['source_message_ids']),
                        source_ref=f"memory:{row['entry_id']}:{row['version']}")
            candidates.append((saved_timestamp, item['importance'] / (1 + age_days / 90), item))
        candidates.sort(key=lambda candidate: candidate[0], reverse=True)
        ranked = sorted(candidates, key=lambda candidate: (candidate[1], candidate[0]), reverse=True)
        inner_categories = ('understanding', 'self_thread')
        inner = [item for _, _, item in ranked if item['category'] in inner_categories and item['status'] != 'completed']
        # Give each kind of inner memory its own space, then fill unused places by rank.
        reserved = [item for _, _, item in candidates if item['category'] in inner_categories
                    and item['status'] != 'completed']
        first = []
        for category in inner_categories:
            first.extend([item for item in reserved if item['category'] == category][:4])
        inner = (first + [item for item in inner if item not in first])[:10]
        recent = [item for _, _, item in candidates if item['category'] in {'episode', 'activity'}
                  and item['status'] in {'active', 'completed'} and item['importance'] >= 5
                  and (item['importance'] >= 7 or is_character_memory(item['content']))][:14]
        result['inner_mind'] = inner
        result['active_commitments'] = [item for _, _, item in candidates if item['category'] == 'commitment'
                                        and item['status'] in {'active', 'planned'}][:6]
        result['recent_episodes'] = recent
        result['core_anchors'] = [item for _, _, item in ranked if item['importance'] >= 8 and item not in recent
                                  and (item['category'] in {'fact', 'preference', 'relationship', 'episode', 'activity'}
                                       and item['status'] in {'active', 'completed'}
                                       or item['category'] == 'commitment' and item['status'] == 'completed')][:10]
    return result
