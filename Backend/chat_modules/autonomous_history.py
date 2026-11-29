"""Read-only, account-bound raw history for the autonomous normal-chat agent."""
from __future__ import annotations

import asyncio
import json
import re
import sqlite3
from contextlib import closing
from pathlib import Path
from .history_rounds import read_recent_round_rows
from .normal_delivery import pending_message_ids


_MEDIA_LINK = re.compile(r'(?:https?://|file://|data:[^,\s]+,|/api/|/chat_images/)\S+', re.IGNORECASE)


def historical_image_attachments(row, *, include_user_sticker_details=True):
    """Small factual projection for a writer that has no attachment tools."""
    output = []
    for attachment in row.get('attachments') or ():
        if not isinstance(attachment, dict) or attachment.get('type') not in ('sticker', 'emoji_asset', 'image'):
            continue
        metadata = attachment.get('metadata')
        metadata = metadata if isinstance(metadata, dict) else {}
        kind = attachment['type']
        asset = {'type': kind}
        if kind in ('sticker', 'emoji_asset') or metadata.get('purpose') == 'sticker':
            asset['purpose'] = 'sticker'
            if row.get('role') == 'user' and not include_user_sticker_details:
                if isinstance(tags := metadata.get('emotions'), list):
                    emotions = [t[:24] for t in tags[:4] if isinstance(t, str) and t.strip()]
                    if emotions:
                        asset['emotions'] = emotions
            else:
                for key, value in (('title', attachment.get('name')), ('intro', metadata.get('intro')),
                                   ('detail', metadata.get('detail'))):
                    if isinstance(value, str):
                        label = ' '.join(_MEDIA_LINK.sub('', value).split())[:180]
                        if label:
                            asset[key] = label
        if row.get('role') == 'assistant':
            if attachment.get('delivery_status') == 'sent':
                asset['delivery_status'] = 'sent'
            source = metadata.get('source')
            if source in ('web_search', 'history_repeat'):
                asset['source'] = source
            if source == 'web_search' and metadata.get('match_kind') in ('exact', 'approximate'):
                asset['match_kind'] = metadata['match_kind']
            if source == 'history_repeat':
                role, index = metadata.get('source_role'), metadata.get('source_image_index')
                if role in ('user', 'assistant'):
                    asset['source_role'] = role
                if type(index) is int and 1 <= index <= 4:
                    asset['source_image_index'] = index
        animated = metadata.get('is_animated')
        if type(animated) is bool:
            asset['is_animated'] = animated
        output.append(asset)
    return output


async def read_history(db_path, *, username, character_id, conversation_id,
                       before_sequence=None, before_message_id=None, through_message_id=None,
                       limit=20, round_limit=None, delivered_only=False):
    """Return chronological visible messages, bound to server-supplied ownership.

    Prefer before_message_id for paging: sequence_number is nullable and is not
    unique in the real schema. Timestamp/sequence/rowid matches the DAO's order.
    through_message_id is inclusive for snapshots of already visible messages.
    delivered_only excludes replies still waiting to be shown to the user.
    The legacy before_sequence filter remains available for known sequence IDs.
    Raw visible content is retained; raw_content contains internal reasoning and
    must never be passed to an agent as if it were a visible chat message.
    """
    if not username or not character_id or not conversation_id:
        return []
    # Server bootstrap may load a longer window; the Agent paging tool remains
    # capped at 40 by its schema.
    limit = max(1, min(int(limit), 120))
    # Internal bootstrap option; the Agent's paging tool still counts messages.
    if round_limit is not None and (type(round_limit) is not int or not 1 <= round_limit <= 100):
        raise ValueError('round_limit must be an integer from 1 to 100')
    for arg, cursor_id in (("before_message_id", before_message_id), ("through_message_id", through_message_id)):
        if cursor_id is not None and (not isinstance(cursor_id, str) or not cursor_id or len(cursor_id) > 256):
            raise ValueError(f"{arg} must be a bounded raw message ID")
    if before_sequence is not None and (type(before_sequence) is not int or before_sequence < 0):
        raise ValueError("before_sequence must be a nonnegative integer")
    if sum(value is not None for value in (before_message_id, through_message_id, before_sequence)) > 1:
        raise ValueError("Use only one history cursor")

    pending_before = pending_message_ids(username, character_id, conversation_id)

    def query():
        path = Path(db_path).resolve()
        if not path.exists():
            return []
        uri = path.as_uri() + "?mode=ro"
        with closing(sqlite3.connect(uri, uri=True, timeout=0.5)) as conn:
            conn.row_factory = sqlite3.Row
            columns = {row[1] for row in conn.execute("PRAGMA table_info(messages)")}
            # Required ownership joins cannot be disabled by tool arguments.
            select = ["COALESCE(NULLIF(m.message_id,''),m.id) AS message_id", "m.role", "m.content",
                      "m.timestamp", "m.sequence_number"]
            for field in ("speaker_name", "speaker_character_id", "quoted_message_json", "system_instruction"):
                if field in columns:
                    select.append("m." + field)
            if "raw_content" in columns:
                select.append("m.raw_content")
            scope = ["u.username=?", "c.character_id=?", "c.id=?", "COALESCE(c.is_hidden,0)=0",
                     "m.role IN ('user','assistant')"]
            scope_args = [username, character_id, conversation_id]
            conditions, args = scope.copy(), scope_args.copy()
            joins = " FROM messages m JOIN conversations c ON c.id=m.conversation_id JOIN users u ON u.id=c.user_id"
            if "deleted_at" in columns:
                conditions.append("m.deleted_at IS NULL")
            if "is_hidden" in columns:
                conditions.append("COALESCE(m.is_hidden,0)=0")
            if delivered_only and pending_before:
                placeholders = ",".join("?" for _ in pending_before)
                conditions.append(f"COALESCE(NULLIF(m.message_id,''),m.id) NOT IN ({placeholders})")
                args.extend(pending_before)
            cursor_id = before_message_id or through_message_id
            if cursor_id is not None:
                # A snapshot can keep its boundary if that message is retracted
                # after the tap. Only visible messages will appear in the result.
                cursor_scope, cursor_args = (scope, scope_args) if through_message_id else (conditions, args)
                anchor = conn.execute(
                    "SELECT COALESCE(m.timestamp,0), COALESCE(m.sequence_number,0), m.rowid" + joins
                    + " WHERE " + " AND ".join(cursor_scope)
                    + " AND COALESCE(NULLIF(m.message_id,''),m.id)=?", cursor_args + [cursor_id]
                ).fetchone()
                if anchor is None:
                    return []
                comparison = "<=" if through_message_id is not None else "<"
                conditions.append(f"(COALESCE(m.timestamp,0), COALESCE(m.sequence_number,0), m.rowid) {comparison} (?, ?, ?)")
                args.extend(tuple(anchor))
            elif before_sequence is not None:
                conditions.append("m.sequence_number < ?")
                args.append(int(before_sequence))
            sql = (
                "SELECT " + ",".join(select) + joins + " WHERE " + " AND ".join(conditions)
                + " ORDER BY COALESCE(m.timestamp,0) DESC, COALESCE(m.sequence_number,0) DESC, m.rowid DESC")
            if round_limit is None:
                rows = conn.execute(sql + ' LIMIT ?', args + [limit]).fetchall()
            else:
                with closing(conn.execute(sql, args)) as cursor:
                    rows = read_recent_round_rows(cursor, round_limit)
            result = []
            for row in reversed(rows):
                item = dict(row)
                from .reply_language_state import decode_language, decode_voice
                raw_delivery = item.pop("raw_content", None)
                meta = decode_language(raw_delivery)
                voice = decode_voice(raw_delivery)
                if voice and item["role"] == "assistant":
                    item["voice_reply"] = voice
                if meta and item["role"] == "assistant":
                    item["reply_language"] = meta
                quoted = item.pop("quoted_message_json", None)
                if quoted:
                    try:
                        parsed = json.loads(quoted)
                        if isinstance(parsed, dict):
                            item["quoted_message"] = parsed
                    except (TypeError, ValueError):
                        pass
                result.append(item)
            # Load only visible, same-conversation image metadata. Without this,
            # a persisted image row looks like empty text and defeats repetition checks.
            if result and conn.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='message_attachments'").fetchone():
                by_id = {item["message_id"]: item for item in result}
                placeholders = ",".join("?" for _ in by_id)
                columns = {row[1] for row in conn.execute('PRAGMA table_info(message_attachments)')}
                metadata_column = ',metadata_json' if 'metadata_json' in columns else ''
                attachments = conn.execute(
                    f"SELECT message_id,type,asset_id,name{metadata_column} FROM message_attachments "
                    f"WHERE conversation_id=? AND message_id IN ({placeholders}) "
                    "AND type IN ('sticker','emoji_asset','image') ORDER BY rowid",
                    [conversation_id, *by_id],
                )
                for attachment in attachments:
                    data = dict(attachment)
                    mid = data.pop("message_id")
                    if by_id[mid]['role'] == 'assistant':
                        data['delivery_status'] = 'sent'
                    raw_metadata = data.pop('metadata_json', None)
                    if raw_metadata:
                        try:
                            metadata = json.loads(raw_metadata)
                            if isinstance(metadata, dict):
                                data['metadata'] = metadata
                        except (ValueError, TypeError):
                            pass
                    by_id[mid].setdefault("attachments", []).append(data)
            if result and conn.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='message_voice_states'").fetchone():
                by_id = {item["message_id"]: item for item in result}
                placeholders = ",".join("?" for _ in by_id)
                columns = {row[1] for row in conn.execute("PRAGMA table_info(message_voice_states)")}
                transcript_column = ",transcript" if "transcript" in columns else ""
                for voice in conn.execute(
                    f"SELECT message_id,voice_status,tts_text{transcript_column} FROM message_voice_states "
                    f"WHERE conversation_id=? AND message_id IN ({placeholders})",
                    [conversation_id, *by_id],
                ):
                    data = dict(voice)
                    mid = data.pop("message_id")
                    by_id[mid]["voice_state"] = data
            for item in result:
                if item["role"] != "assistant":
                    continue
                voice = item.get("voice_state") or {}
                status = voice.get("voice_status")
                if status == "ready":
                    item["voice_delivery"] = {"status": "sent", "transcript": (
                        voice.get("transcript") or voice.get("tts_text") or "")}
                elif status in {"failed", "pending"}:
                    item["voice_delivery"] = {"status": status}
                elif (item.get("voice_reply") or {}).get("enabled"):
                    item["voice_delivery"] = {"status": "not_sent"}
            return result

    rows = await asyncio.to_thread(query)
    pending = pending_before | pending_message_ids(username, character_id, conversation_id)
    visible = []
    for row in rows:
        if row['message_id'] in pending:
            if delivered_only:
                continue
            if row.pop('attachments', None) and not row.get('content'):
                continue
            if row.pop('voice_state', None) or row.get('voice_delivery'):
                # Even synthesized audio may still be waiting for paced delivery.
                row['voice_delivery'] = {'status': 'pending'}
        visible.append(row)
    return visible
