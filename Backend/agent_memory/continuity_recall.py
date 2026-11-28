"""Find bounded, permission-scoped continuity evidence before the Agent replies."""
from __future__ import annotations

from contextlib import closing
import json
from pathlib import Path
import re
import sqlite3
import time
import unicodedata

from .evidence import RAW_SELECT
from .store import list_entries


_TOPIC_FILLER = re.compile(
    r"要不(?:然)?|我们|咱们|咱俩|我的|你的|还记得|记不记得|上次|上回|那次|以前|之前|"
    r"第一次|首次|再一次|继续|接着|又到|又来(?:到|了)?|来(?:到|了)|回到|再去|再来|一起|"
    r"你好|谢谢|晚安|哈哈|"
    r"\b(?:remember|last time|first time|again|let's|we|you|please)\b",
    re.I,
)
_GENERIC_TERMS = {'现在', '这个', '那个', '什么', '可以', '怎样', '怎么', '看看', '一下', '地方', '东西'}
_MESSAGE_ID = "COALESCE(NULLIF(m.message_id,''),m.id)"
_WITH_ROWID = RAW_SELECT.replace('m.speaker_character_id\n', 'm.speaker_character_id,m.rowid AS row_id\n')


def _topic_words(text: str) -> list[str]:
    topical = _TOPIC_FILLER.sub(' ', unicodedata.normalize('NFKC', text[-300:]).lower())
    words = (match.rstrip('啊吧吗嘛呢呀了哦哟喔呗')
             for match in re.findall(r'[\u3400-\u9fff]{2,}|[a-z0-9]{2,}', topical))
    topics = dict.fromkeys(word for word in words
                           if len(word) >= 2 and word not in _GENERIC_TERMS and not word.isdecimal())
    # Keep the original phrase and also search the compact wording used in older turns.
    for word in tuple(topics):
        if len(word) == 3 and word[1] == '个':
            topics.setdefault(word[0] + word[2])
    return list(topics)[:12]


def _history_scenes(conn, store, words, excluded_ids):
    # Long name fragments rank above isolated common bigrams. Preserve words
    # from different parts of the user's message, such as a place and activity.
    phrases = [word for word in words if len(word) <= 18]
    fragments = [word[i:i + size] for size in (3, 2) for word in words if not word.isascii()
                 for i in range(len(word) - size + 1) if word[i:i + size] not in _GENERIC_TERMS]
    terms = list(dict.fromkeys(phrases + fragments))[:24]
    if not terms:
        return []
    visible = _WITH_ROWID + f""" AND {_MESSAGE_ID} NOT IN (
        SELECT CAST(value AS TEXT) FROM json_each(?)
    ) AND {_MESSAGE_ID} NOT IN (
        SELECT CAST(ref.value AS TEXT)
        FROM agent_memory_heads h JOIN agent_memory_versions v
          ON v.entry_id=h.entry_id AND v.version=h.version, json_each(v.source_message_ids) ref
        WHERE h.username=?1 AND h.character_id=?2 AND h.epoch=? AND v.status='retracted'
    )"""
    visibility_args = [store.username, store.character_id, excluded_ids, store.epoch]
    rank = '+'.join('((instr(lower(content), ?) > 0) * ?)' for term in terms)
    term_args = [value for term in terms for value in (term, min(6, len(term) - 1))]
    anchors = conn.execute(f"""WITH visible AS ({visible}), ranked AS (
        SELECT *, {rank} AS score FROM visible
    ) SELECT * FROM ranked WHERE score>0
      ORDER BY score DESC, conversation_id=? DESC, timestamp DESC, row_id DESC LIMIT 12""",
        [*visibility_args, *term_args, store.conversation_id]).fetchall()
    def scene_at(anchor, seen):
        before = conn.execute(visible + """
            AND m.conversation_id=? AND (COALESCE(m.timestamp,0),m.rowid)<(?,?)
            ORDER BY COALESCE(m.timestamp,0) DESC,m.rowid DESC LIMIT 2""",
            [*visibility_args, anchor['conversation_id'], anchor['timestamp'] or 0, anchor['row_id']]).fetchall()
        after = conn.execute(visible + """
            AND m.conversation_id=? AND (COALESCE(m.timestamp,0),m.rowid)>(?,?)
            ORDER BY COALESCE(m.timestamp,0),m.rowid LIMIT 2""",
            [*visibility_args, anchor['conversation_id'], anchor['timestamp'] or 0, anchor['row_id']]).fetchall()
        messages = []
        for row in [*reversed(before), anchor, *after]:
            if row['message_id'] in seen or not row['content']:
                continue
            seen.add(row['message_id'])
            messages.append({**{key: row[key] for key in ('message_id', 'role', 'speaker_character_id', 'timestamp')},
                             'content': row['content'][:700]})
        return {'conversation_id': anchor['conversation_id'], 'messages': messages}

    scenes = []
    seen = set()
    for anchor in anchors:
        if anchor['message_id'] in seen:
            continue
        scene = scene_at(anchor, seen)
        if scene['messages']:
            scenes.append(scene)
        if len(scenes) == 3:
            break

    # Repeated mentions of a place can outrank all hits for a short activity.
    # Give an exact topic absent from the shortlist one chance to add context.
    covered_text = '\n'.join(row['content'].lower() for scene in scenes for row in scene['messages'])
    covered = {phrase for phrase in phrases if phrase in covered_text}
    missing = [phrase for phrase in phrases if phrase not in covered]
    if covered and missing:
        try:
            alternatives = conn.execute(f"""SELECT * FROM ({visible}) WHERE EXISTS (
                SELECT 1 FROM json_each(?) topic WHERE instr(lower(content),topic.value)>0
            ) ORDER BY conversation_id=? DESC,timestamp DESC,row_id DESC LIMIT 3""",
                [*visibility_args, json.dumps(missing), store.conversation_id]).fetchall()
            kept = scenes[:2]
            kept_ids = {row['message_id'] for scene in kept for row in scene['messages']}
            for anchor in alternatives:
                seen = set(kept_ids)
                scene = scene_at(anchor, seen)
                addition = '\n'.join(row['content'].lower() for row in scene['messages'])
                if any(phrase in addition for phrase in covered) and any(phrase in addition for phrase in missing):
                    scenes = [*kept, scene]
                    break
        except sqlite3.OperationalError as exc:
            if exc.sqlite_errorcode != sqlite3.SQLITE_INTERRUPT:
                raise
    return scenes


def recall_continuity(store, user_text: str, excluded_ids) -> dict:
    words = _topic_words(user_text)
    result = {'continuity_memory_matches': [], 'continuity_history_matches': []}
    if not words:
        return result
    uri = Path(store.path).as_uri() + '?mode=ro'
    with closing(sqlite3.connect(uri, uri=True, timeout=0.5)) as conn:
        conn.row_factory = sqlite3.Row
        conn.execute('BEGIN')
        scope = conn.execute('SELECT epoch,enabled FROM agent_memory_state WHERE username=? AND character_id=?',
                             (store.username, store.character_id)).fetchone()
        if not scope or not scope['enabled'] or scope['epoch'] != store.epoch:
            return result
        episodes = list_entries(conn, store.username, store.character_id, conversation_id=store.conversation_id,
                                query=' '.join(words), kind='fact', category='episode', limit=12, rank_by_importance=True)
        result['continuity_memory_matches'] = [
            {key: item[key] for key in ('content', 'status', 'certainty', 'occurred_at', 'source_ref')}
            for item in episodes if item['status'] in ('active', 'completed')
        ][:6]
        # Historical chat rows have no reset-generation marker. Preserve the
        # user's reset by keeping automatic archive lookup in the original epoch.
        if store.epoch == 0:
            stop_at = time.monotonic() + 0.75
            conn.set_progress_handler(lambda: int(time.monotonic() >= stop_at), 2000)
            try:
                result['continuity_history_matches'] = _history_scenes(conn, store, words, excluded_ids)
            except sqlite3.OperationalError as exc:
                if exc.sqlite_errorcode != sqlite3.SQLITE_INTERRUPT:
                    raise
    return result
