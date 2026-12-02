"""SQLite persistence and wire-state helpers for Temporary Group Chat Auto-Continue."""
from __future__ import annotations

from contextlib import closing
import json
from pathlib import Path
import sqlite3
import time
from typing import Any

from .TempGroupPrompts import (
    TEMP_GROUP_DISSOLVED_BY_USER_NOTICE,
    TEMP_GROUP_DISSOLVED_NOTICE,
    TEMP_GROUP_DISSOLVED_SCENE_NOTICE,
    TEMP_GROUP_LEAVE_NOTICE,
)

TEMP_GROUP_AUTO_CONTINUE_ENABLED = True
DEFAULT_MAX_AUTO_CONTINUE = 10
NOTICE_KIND_LEAVE = "temp_group_leave"
NOTICE_KIND_DISSOLVED = "temp_group_dissolved"
_UNSET = object()

_CREATE_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS normal_temp_group_sessions (
    user_id INTEGER NOT NULL,
    character_id TEXT NOT NULL,
    conversation_id TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 0,
    participants_json TEXT NOT NULL DEFAULT '[]',
    last_speaker_id TEXT NOT NULL DEFAULT '',
    consecutive_speaker_id TEXT NOT NULL DEFAULT '',
    consecutive_turns INTEGER NOT NULL DEFAULT 0,
    silent_turns_json TEXT NOT NULL DEFAULT '{}',
    auto_continue_count INTEGER NOT NULL DEFAULT 0,
    max_auto_continue INTEGER NOT NULL DEFAULT 10,
    pending_interrupter_json TEXT NOT NULL DEFAULT '',
    updated_at INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, character_id, conversation_id)
)
"""


def resolve_db_path(db_path: Any = None) -> str:
    if db_path:
        return str(db_path)
    try:
        from ..db import get_database
        db = get_database()
        if db is not None and getattr(db, "db_path", None):
            return str(db.db_path)
    except Exception:
        pass
    try:
        from .. import config
        if getattr(config, "DB_PATH", None):
            return str(config.DB_PATH)
    except Exception:
        pass
    return ""


def ensure_temp_group_table(conn: sqlite3.Connection) -> None:
    conn.execute(_CREATE_TABLE_SQL)
    cols = {row[1] for row in conn.execute("PRAGMA table_info(normal_temp_group_sessions)").fetchall()}
    if "pending_interrupter_json" not in cols:
        conn.execute(
            "ALTER TABLE normal_temp_group_sessions "
            "ADD COLUMN pending_interrupter_json TEXT NOT NULL DEFAULT ''"
        )


def _now_ms() -> int:
    return int(time.time() * 1000)


def _connect(db_path: str, *, timeout: float = 2.0) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path, timeout=timeout)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout = 1000")
    return conn


def _resolve_user_id(conn: sqlite3.Connection, username: str) -> int | None:
    uname = str(username or "").strip()
    if not uname:
        return None
    row = conn.execute("SELECT id FROM users WHERE username = ? LIMIT 1", (uname,)).fetchone()
    if row is None:
        return None
    return int(row[0])


def _normalize_participants(raw: Any, primary_character_id: str = "") -> list[dict[str, Any]]:
    if isinstance(raw, str):
        try:
            raw = json.loads(raw or "[]")
        except Exception:
            raw = []
    if not isinstance(raw, list):
        return []
    out: list[dict[str, Any]] = []
    seen: set[str] = set()
    primary_id = str(primary_character_id or "").strip()
    for item in raw:
        if not isinstance(item, dict):
            continue
        cid = str(item.get("character_id") or "").strip()
        if not cid or cid in seen:
            continue
        seen.add(cid)
        name = str(item.get("name") or cid).strip() or cid
        is_primary = bool(item.get("is_primary")) if "is_primary" in item else (cid == primary_id)
        if primary_id and cid == primary_id:
            is_primary = True
        out.append({
            "character_id": cid,
            "name": name,
            "is_primary": is_primary,
        })
    return out


def _normalize_silent_turns(raw: Any, participant_ids: set[str] | None = None) -> dict[str, int]:
    if isinstance(raw, str):
        try:
            raw = json.loads(raw or "{}")
        except Exception:
            raw = {}
    if not isinstance(raw, dict):
        return {}
    out: dict[str, int] = {}
    for k, v in raw.items():
        cid = str(k or "").strip()
        if not cid:
            continue
        if participant_ids is not None and cid not in participant_ids:
            continue
        try:
            out[cid] = max(0, int(v))
        except (TypeError, ValueError):
            out[cid] = 0
    if participant_ids is not None:
        for cid in participant_ids:
            out.setdefault(cid, 0)
    return out


def _normalize_pending_interrupter(raw: Any) -> dict[str, Any] | None:
    if isinstance(raw, str):
        raw = raw.strip()
        if not raw:
            return None
        try:
            raw = json.loads(raw)
        except Exception:
            return None
    if not isinstance(raw, dict):
        return None
    speaker_id = str(raw.get("speaker_id") or "").strip()
    if not speaker_id:
        return None
    raw_scores = raw.get("scores")
    scores = dict(raw_scores) if isinstance(raw_scores, dict) else {}
    return {
        "speaker_id": speaker_id,
        "interrupted_speaker_id": str(raw.get("interrupted_speaker_id") or "").strip(),
        "interrupted_speaker_name": str(raw.get("interrupted_speaker_name") or "").strip(),
        "cut_in_hook": str(raw.get("cut_in_hook") or "").strip()[:240],
        "scores": scores,
    }


def _row_to_session(row: sqlite3.Row | None, primary_character_id: str = "") -> dict[str, Any] | None:
    if row is None:
        return None
    participants = _normalize_participants(row["participants_json"], primary_character_id or row["character_id"])
    pids = {p["character_id"] for p in participants}
    max_auto = max(1, int(row["max_auto_continue"] or DEFAULT_MAX_AUTO_CONTINUE))
    count = max(0, int(row["auto_continue_count"] or 0))
    pending_raw = row["pending_interrupter_json"] if "pending_interrupter_json" in row.keys() else ""
    pending_interrupter = _normalize_pending_interrupter(pending_raw)
    if pending_interrupter is not None and pending_interrupter["speaker_id"] not in pids:
        pending_interrupter = None
    return {
        "user_id": int(row["user_id"]),
        "character_id": str(row["character_id"]),
        "conversation_id": str(row["conversation_id"]),
        "active": bool(int(row["active"] or 0)),
        "participants": participants,
        "last_speaker_id": str(row["last_speaker_id"] or ""),
        "consecutive_speaker_id": str(row["consecutive_speaker_id"] or ""),
        "consecutive_turns": max(0, int(row["consecutive_turns"] or 0)),
        "silent_turns": _normalize_silent_turns(row["silent_turns_json"], pids),
        "auto_continue_count": count,
        "max_auto_continue": max_auto,
        "pending_interrupter": pending_interrupter,
        "updated_at": int(row["updated_at"] or 0),
    }


def inactive_wire_state(*, max_auto_continue: int = DEFAULT_MAX_AUTO_CONTINUE) -> dict[str, Any]:
    return {
        "active": False,
        "should_auto_continue": False,
        "participants": [],
        "auto_continue_count": 0,
        "max_auto_continue": max(1, int(max_auto_continue or DEFAULT_MAX_AUTO_CONTINUE)),
    }


def to_wire_state(
    session: dict[str, Any] | None,
    *,
    should_auto_continue: bool | None = None,
) -> dict[str, Any]:
    if not isinstance(session, dict):
        return inactive_wire_state()
    active = bool(session.get("active"))
    participants = _normalize_participants(
        session.get("participants"),
        str(session.get("character_id") or ""),
    )
    if not active or len(participants) <= 1:
        return inactive_wire_state(max_auto_continue=int(session.get("max_auto_continue") or DEFAULT_MAX_AUTO_CONTINUE))
    count = max(0, int(session.get("auto_continue_count") or 0))
    max_auto = max(1, int(session.get("max_auto_continue") or DEFAULT_MAX_AUTO_CONTINUE))
    if should_auto_continue is None:
        effective_should = active and count < max_auto
    else:
        effective_should = bool(active and should_auto_continue and count < max_auto)
    return {
        "active": True,
        "should_auto_continue": effective_should,
        "participants": participants,
        "auto_continue_count": count,
        "max_auto_continue": max_auto,
    }


def build_temp_group_state_event(
    session: dict[str, Any] | None,
    *,
    should_auto_continue: bool | None = None,
) -> dict[str, Any]:
    return {
        "type": "temp_group_state",
        **to_wire_state(session, should_auto_continue=should_auto_continue),
    }


def build_system_notice_event(notice_kind: str, notice_text: str) -> dict[str, Any]:
    return {
        "type": "system_notice",
        "notice_kind": str(notice_kind or "").strip(),
        "notice_text": str(notice_text or "").strip(),
    }


def leave_notice_event(name: str) -> dict[str, Any]:
    clean_name = str(name or "").strip() or "角色"
    return build_system_notice_event(
        NOTICE_KIND_LEAVE,
        TEMP_GROUP_LEAVE_NOTICE.format(name=clean_name),
    )


def dissolved_notice_event(*, reason: str = "") -> dict[str, Any]:
    key = str(reason or "").strip().lower()
    if key == "user_command":
        text = TEMP_GROUP_DISSOLVED_BY_USER_NOTICE
    elif key == "scene_changed":
        text = TEMP_GROUP_DISSOLVED_SCENE_NOTICE
    else:
        text = TEMP_GROUP_DISSOLVED_NOTICE
    return build_system_notice_event(NOTICE_KIND_DISSOLVED, text)


def _save_session_on_conn(conn: sqlite3.Connection, session: dict[str, Any]) -> dict[str, Any]:
    ensure_temp_group_table(conn)
    updated_at = _now_ms()
    session = dict(session)
    session["updated_at"] = updated_at
    pending_norm = _normalize_pending_interrupter(session.get("pending_interrupter")) if session.get("active") else None
    session["pending_interrupter"] = pending_norm
    pending_json = json.dumps(pending_norm, ensure_ascii=False) if pending_norm else ""
    conn.execute(
        """
        INSERT INTO normal_temp_group_sessions (
            user_id, character_id, conversation_id, active,
            participants_json, last_speaker_id, consecutive_speaker_id,
            consecutive_turns, silent_turns_json, auto_continue_count,
            max_auto_continue, pending_interrupter_json, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id, character_id, conversation_id) DO UPDATE SET
            active = excluded.active,
            participants_json = excluded.participants_json,
            last_speaker_id = excluded.last_speaker_id,
            consecutive_speaker_id = excluded.consecutive_speaker_id,
            consecutive_turns = excluded.consecutive_turns,
            silent_turns_json = excluded.silent_turns_json,
            auto_continue_count = excluded.auto_continue_count,
            max_auto_continue = excluded.max_auto_continue,
            pending_interrupter_json = excluded.pending_interrupter_json,
            updated_at = excluded.updated_at
        """,
        (
            int(session["user_id"]),
            str(session["character_id"]),
            str(session["conversation_id"]),
            1 if session.get("active") else 0,
            json.dumps(session.get("participants") or [], ensure_ascii=False),
            str(session.get("last_speaker_id") or ""),
            str(session.get("consecutive_speaker_id") or ""),
            max(0, int(session.get("consecutive_turns") or 0)),
            json.dumps(session.get("silent_turns") or {}, ensure_ascii=False),
            max(0, int(session.get("auto_continue_count") or 0)),
            max(1, int(session.get("max_auto_continue") or DEFAULT_MAX_AUTO_CONTINUE)),
            pending_json,
            updated_at,
        ),
    )
    return session


def get_temp_group_session(
    db_path: Any,
    username: str,
    character_id: str,
    conversation_id: str,
) -> dict[str, Any] | None:
    path_str = resolve_db_path(db_path)
    if not path_str or not username or not character_id or not conversation_id:
        return None
    if not Path(path_str).is_file():
        return None
    with closing(_connect(path_str)) as conn:
        user_id = _resolve_user_id(conn, username)
        if user_id is None:
            return None
        ensure_temp_group_table(conn)
        row = conn.execute(
            """
            SELECT * FROM normal_temp_group_sessions
             WHERE user_id = ? AND character_id = ? AND conversation_id = ?
             LIMIT 1
            """,
            (user_id, str(character_id), str(conversation_id)),
        ).fetchone()
        return _row_to_session(row, str(character_id))


def is_temp_group_active(
    db_path: Any,
    username: str,
    character_id: str,
    conversation_id: str,
) -> bool:
    if not TEMP_GROUP_AUTO_CONTINUE_ENABLED:
        return False
    session = get_temp_group_session(db_path, username, character_id, conversation_id)
    return bool(session and session.get("active") and len(session.get("participants") or []) >= 2)


async def is_temp_group_active_on_connection(
    conn: Any,
    username: str,
    character_id: str,
    conversation_id: str,
) -> bool:
    """Async helper for aiosqlite callers such as scheduled_followup."""
    if not TEMP_GROUP_AUTO_CONTINUE_ENABLED:
        return False
    if not username or not character_id or not conversation_id:
        return False
    try:
        async with conn.execute(
            """
            SELECT s.active, s.participants_json
              FROM normal_temp_group_sessions s
              JOIN users u ON u.id = s.user_id
             WHERE u.username = ? AND s.character_id = ? AND s.conversation_id = ?
             LIMIT 1
            """,
            (str(username), str(character_id), str(conversation_id)),
        ) as cur:
            row = await cur.fetchone()
    except Exception:
        return False
    if not row:
        return False
    active = bool(int(row[0] or 0))
    if not active:
        return False
    participants = _normalize_participants(row[1], str(character_id))
    return len(participants) >= 2


def read_temp_group_for_user(
    db_path: Any,
    username: str,
    character_id: str,
    conversation_id: str,
) -> dict[str, Any] | None:
    """Return wire-format temp group state only for a conversation owned by this user."""
    path_str = resolve_db_path(db_path)
    if not path_str or not username or not character_id or not conversation_id:
        return None
    path = Path(path_str).resolve()
    if not path.is_file():
        return None
    with closing(_connect(str(path))) as conn:
        owned = conn.execute(
            """
            SELECT u.id FROM conversations c
              JOIN users u ON u.id = c.user_id
             WHERE c.id = ? AND c.character_id = ? AND u.username = ?
               AND COALESCE(c.is_hidden, 0) = 0
             LIMIT 1
            """,
            (str(conversation_id), str(character_id), str(username)),
        ).fetchone()
        if not owned:
            return None
        user_id = int(owned[0])
        ensure_temp_group_table(conn)
        row = conn.execute(
            """
            SELECT * FROM normal_temp_group_sessions
             WHERE user_id = ? AND character_id = ? AND conversation_id = ?
             LIMIT 1
            """,
            (user_id, str(character_id), str(conversation_id)),
        ).fetchone()
        session = _row_to_session(row, str(character_id))
        return to_wire_state(session)


def activate_or_add_participants(
    db_path: Any,
    username: str,
    character_id: str,
    conversation_id: str,
    *,
    primary_name: str,
    guest_participants: list[dict[str, Any]],
    reset_auto_continue: bool = True,
    max_auto_continue: int = DEFAULT_MAX_AUTO_CONTINUE,
) -> dict[str, Any] | None:
    path_str = resolve_db_path(db_path)
    if not path_str or not username or not character_id or not conversation_id:
        return None
    primary_id = str(character_id).strip()
    primary_label = str(primary_name or primary_id).strip() or primary_id
    with closing(_connect(path_str)) as conn, conn:
        user_id = _resolve_user_id(conn, username)
        if user_id is None:
            return None
        ensure_temp_group_table(conn)
        row = conn.execute(
            """
            SELECT * FROM normal_temp_group_sessions
             WHERE user_id = ? AND character_id = ? AND conversation_id = ?
             LIMIT 1
            """,
            (user_id, primary_id, str(conversation_id)),
        ).fetchone()
        existing = _row_to_session(row, primary_id)
        existing_participants = list(existing["participants"]) if (existing and existing.get("active")) else []
        by_id: dict[str, dict[str, Any]] = {}
        ordered_ids: list[str] = []

        def _add(cid: str, name: str, is_primary: bool) -> None:
            cid = str(cid or "").strip()
            if not cid:
                return
            clean_name = str(name or cid).strip() or cid
            if cid not in by_id:
                ordered_ids.append(cid)
                by_id[cid] = {"character_id": cid, "name": clean_name, "is_primary": is_primary}
            else:
                if clean_name and by_id[cid]["name"] == cid:
                    by_id[cid]["name"] = clean_name
                if is_primary:
                    by_id[cid]["is_primary"] = True

        _add(primary_id, primary_label, True)
        for p in existing_participants:
            _add(p["character_id"], p["name"], p["character_id"] == primary_id)
        for g in guest_participants or []:
            if not isinstance(g, dict):
                continue
            gid = str(g.get("character_id") or "").strip()
            if not gid:
                continue
            _add(gid, str(g.get("name") or gid), gid == primary_id)

        participants = [by_id[cid] for cid in ordered_ids]
        pids = set(ordered_ids)
        active = len(participants) >= 2
        silent = _normalize_silent_turns(
            existing.get("silent_turns") if (existing and existing.get("active")) else {},
            pids,
        )
        existing_pending = (
            None
            if reset_auto_continue
            else (existing.get("pending_interrupter") if (existing and existing.get("active")) else None)
        )
        if existing_pending and existing_pending.get("speaker_id") not in pids:
            existing_pending = None
        session = {
            "user_id": user_id,
            "character_id": primary_id,
            "conversation_id": str(conversation_id),
            "active": active,
            "participants": participants if active else [],
            "last_speaker_id": str(existing.get("last_speaker_id") or "") if (existing and existing.get("active")) else "",
            "consecutive_speaker_id": str(existing.get("consecutive_speaker_id") or "") if (existing and existing.get("active")) else "",
            "consecutive_turns": int(existing.get("consecutive_turns") or 0) if (existing and existing.get("active")) else 0,
            "silent_turns": silent if active else {},
            "auto_continue_count": 0 if reset_auto_continue else (int(existing.get("auto_continue_count") or 0) if existing else 0),
            "max_auto_continue": max(1, int((existing.get("max_auto_continue") if existing else None) or max_auto_continue or DEFAULT_MAX_AUTO_CONTINUE)),
            "pending_interrupter": existing_pending if active else None,
        }
        return _save_session_on_conn(conn, session)


def record_speaker_turn(
    db_path: Any,
    username: str,
    character_id: str,
    conversation_id: str,
    speaker_id: str,
    *,
    increment_auto_continue: bool = False,
    pending_interrupter: Any = _UNSET,
) -> dict[str, Any] | None:
    path_str = resolve_db_path(db_path)
    sid = str(speaker_id or "").strip()
    if not path_str or not username or not character_id or not conversation_id or not sid:
        return None
    with closing(_connect(path_str)) as conn, conn:
        user_id = _resolve_user_id(conn, username)
        if user_id is None:
            return None
        ensure_temp_group_table(conn)
        row = conn.execute(
            """
            SELECT * FROM normal_temp_group_sessions
             WHERE user_id = ? AND character_id = ? AND conversation_id = ?
             LIMIT 1
            """,
            (user_id, str(character_id), str(conversation_id)),
        ).fetchone()
        session = _row_to_session(row, str(character_id))
        if not session or not session.get("active"):
            return session
        if session["consecutive_speaker_id"] == sid:
            session["consecutive_turns"] = int(session.get("consecutive_turns") or 0) + 1
        else:
            session["consecutive_speaker_id"] = sid
            session["consecutive_turns"] = 1
        session["last_speaker_id"] = sid
        silent = dict(session.get("silent_turns") or {})
        pids = set()
        for p in session.get("participants") or []:
            pid = p["character_id"]
            pids.add(pid)
            silent[pid] = 0 if pid == sid else int(silent.get(pid, 0)) + 1
        session["silent_turns"] = silent
        if increment_auto_continue:
            session["auto_continue_count"] = int(session.get("auto_continue_count") or 0) + 1
        if pending_interrupter is not _UNSET:
            norm_pending = _normalize_pending_interrupter(pending_interrupter)
            if norm_pending is not None and norm_pending["speaker_id"] not in pids:
                norm_pending = None
            session["pending_interrupter"] = norm_pending
        return _save_session_on_conn(conn, session)


def reset_auto_continue_count(
    db_path: Any,
    username: str,
    character_id: str,
    conversation_id: str,
    *,
    clear_pending: bool = True,
) -> dict[str, Any] | None:
    path_str = resolve_db_path(db_path)
    if not path_str or not username or not character_id or not conversation_id:
        return None
    with closing(_connect(path_str)) as conn, conn:
        user_id = _resolve_user_id(conn, username)
        if user_id is None:
            return None
        ensure_temp_group_table(conn)
        row = conn.execute(
            """
            SELECT * FROM normal_temp_group_sessions
             WHERE user_id = ? AND character_id = ? AND conversation_id = ?
             LIMIT 1
            """,
            (user_id, str(character_id), str(conversation_id)),
        ).fetchone()
        session = _row_to_session(row, str(character_id))
        if not session or not session.get("active"):
            return session
        session["auto_continue_count"] = 0
        if clear_pending:
            session["pending_interrupter"] = None
        return _save_session_on_conn(conn, session)


def set_pending_interrupter(
    db_path: Any,
    username: str,
    character_id: str,
    conversation_id: str,
    pending_interrupter: dict[str, Any] | None,
) -> dict[str, Any] | None:
    path_str = resolve_db_path(db_path)
    if not path_str or not username or not character_id or not conversation_id:
        return None
    with closing(_connect(path_str)) as conn, conn:
        user_id = _resolve_user_id(conn, username)
        if user_id is None:
            return None
        ensure_temp_group_table(conn)
        row = conn.execute(
            """
            SELECT * FROM normal_temp_group_sessions
             WHERE user_id = ? AND character_id = ? AND conversation_id = ?
             LIMIT 1
            """,
            (user_id, str(character_id), str(conversation_id)),
        ).fetchone()
        session = _row_to_session(row, str(character_id))
        if not session or not session.get("active"):
            return session
        pids = {p["character_id"] for p in (session.get("participants") or [])}
        norm_pending = _normalize_pending_interrupter(pending_interrupter)
        if norm_pending is not None and norm_pending["speaker_id"] not in pids:
            norm_pending = None
        session["pending_interrupter"] = norm_pending
        return _save_session_on_conn(conn, session)


def consume_pending_interrupter(
    db_path: Any,
    username: str,
    character_id: str,
    conversation_id: str,
) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    """Atomically read and clear pending_interrupter from an active session."""
    path_str = resolve_db_path(db_path)
    if not path_str or not username or not character_id or not conversation_id:
        return None, None
    with closing(_connect(path_str)) as conn, conn:
        user_id = _resolve_user_id(conn, username)
        if user_id is None:
            return None, None
        ensure_temp_group_table(conn)
        row = conn.execute(
            """
            SELECT * FROM normal_temp_group_sessions
             WHERE user_id = ? AND character_id = ? AND conversation_id = ?
             LIMIT 1
            """,
            (user_id, str(character_id), str(conversation_id)),
        ).fetchone()
        session = _row_to_session(row, str(character_id))
        if not session or not session.get("active"):
            return session, None
        pending = session.get("pending_interrupter")
        if not pending:
            return session, None
        pids = {p["character_id"] for p in (session.get("participants") or [])}
        valid_pending = pending if pending.get("speaker_id") in pids else None
        session["pending_interrupter"] = None
        saved = _save_session_on_conn(conn, session)
        return saved, valid_pending


def clear_pending_interrupter(
    db_path: Any,
    username: str,
    character_id: str,
    conversation_id: str,
) -> dict[str, Any] | None:
    return set_pending_interrupter(db_path, username, character_id, conversation_id, None)


def remove_participants(
    db_path: Any,
    username: str,
    character_id: str,
    conversation_id: str,
    leaving_ids: list[str],
) -> tuple[dict[str, Any] | None, list[dict[str, Any]], bool]:
    """Remove leaving_ids from active session; auto-dissolve if <= 1 or primary left."""
    path_str = resolve_db_path(db_path)
    leave_set = {str(cid or "").strip() for cid in (leaving_ids or []) if str(cid or "").strip()}
    if not path_str or not username or not character_id or not conversation_id or not leave_set:
        return get_temp_group_session(db_path, username, character_id, conversation_id), [], False
    primary_id = str(character_id).strip()
    with closing(_connect(path_str)) as conn, conn:
        user_id = _resolve_user_id(conn, username)
        if user_id is None:
            return None, [], False
        ensure_temp_group_table(conn)
        row = conn.execute(
            """
            SELECT * FROM normal_temp_group_sessions
             WHERE user_id = ? AND character_id = ? AND conversation_id = ?
             LIMIT 1
            """,
            (user_id, primary_id, str(conversation_id)),
        ).fetchone()
        session = _row_to_session(row, primary_id)
        if not session or not session.get("active"):
            return session, [], False
        removed = [p for p in session["participants"] if p["character_id"] in leave_set]
        if not removed:
            return session, [], False
        remaining = [p for p in session["participants"] if p["character_id"] not in leave_set]
        primary_remains = any(p["character_id"] == primary_id for p in remaining)
        auto_dissolved = len(remaining) <= 1 or not primary_remains
        if auto_dissolved:
            session["active"] = False
            session["participants"] = []
            session["last_speaker_id"] = ""
            session["consecutive_speaker_id"] = ""
            session["consecutive_turns"] = 0
            session["silent_turns"] = {}
            session["auto_continue_count"] = 0
            session["pending_interrupter"] = None
        else:
            rem_ids = {p["character_id"] for p in remaining}
            session["participants"] = remaining
            session["silent_turns"] = _normalize_silent_turns(session.get("silent_turns"), rem_ids)
            if session["last_speaker_id"] not in rem_ids:
                session["last_speaker_id"] = ""
            if session["consecutive_speaker_id"] not in rem_ids:
                session["consecutive_speaker_id"] = ""
                session["consecutive_turns"] = 0
            pending = session.get("pending_interrupter")
            if isinstance(pending, dict) and pending.get("speaker_id") not in rem_ids:
                session["pending_interrupter"] = None
        saved = _save_session_on_conn(conn, session)
        return saved, removed, auto_dissolved


def dissolve_temp_group(
    db_path: Any,
    username: str,
    character_id: str,
    conversation_id: str,
) -> dict[str, Any] | None:
    path_str = resolve_db_path(db_path)
    if not path_str or not username or not character_id or not conversation_id:
        return None
    with closing(_connect(path_str)) as conn, conn:
        user_id = _resolve_user_id(conn, username)
        if user_id is None:
            return None
        ensure_temp_group_table(conn)
        row = conn.execute(
            """
            SELECT * FROM normal_temp_group_sessions
             WHERE user_id = ? AND character_id = ? AND conversation_id = ?
             LIMIT 1
            """,
            (user_id, str(character_id), str(conversation_id)),
        ).fetchone()
        existing = _row_to_session(row, str(character_id))
        max_auto = int(existing["max_auto_continue"]) if existing else DEFAULT_MAX_AUTO_CONTINUE
        session = {
            "user_id": user_id,
            "character_id": str(character_id),
            "conversation_id": str(conversation_id),
            "active": False,
            "participants": [],
            "last_speaker_id": "",
            "consecutive_speaker_id": "",
            "consecutive_turns": 0,
            "silent_turns": {},
            "auto_continue_count": 0,
            "max_auto_continue": max_auto,
            "pending_interrupter": None,
        }
        return _save_session_on_conn(conn, session)
