"""Unit & integration tests for Backend Temporary Group Chat Auto-Continue."""
from __future__ import annotations

import asyncio
import json
import sqlite3
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.testclient import TestClient

from Backend.chat_modules import (
    autonomous_business,
    autonomous_followup,
    live_reply_batch,
    live_turn,
    service,
    temp_group_arbiter,
    temp_group_continue,
    temp_group_session,
)
from Backend.chat_modules.temp_group_arbiter import (
    ARBITER_ENDPOINT,
    ARBITER_MODEL,
    evaluate_arbiter_decision,
    filter_non_thought_messages,
    parse_arbiter_json,
    run_temp_group_arbiter,
)
from Backend.chat_modules.temp_group_continue import (
    GroupContinueRequest,
    TempGroupContinueTurn,
    handle_temp_group_continue_request,
    supersede_active_temp_group_continue,
)
from Backend.chat_modules.temp_group_session import (
    DEFAULT_MAX_AUTO_CONTINUE,
    activate_or_add_participants,
    build_temp_group_state_event,
    dissolve_temp_group,
    get_temp_group_session,
    is_temp_group_active,
    is_temp_group_active_on_connection,
    read_temp_group_for_user,
    record_speaker_turn,
    remove_participants,
    reset_auto_continue_count,
)
from Backend.utils import ChatMessage, ChatRequest


ROOT = Path(__file__).resolve().parents[1]


def _init_temp_db(tmp_path: Path) -> Path:
    db_path = tmp_path / "temp_group_test.sqlite"
    with sqlite3.connect(db_path) as conn:
        conn.executescript(
            """
            CREATE TABLE users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL
            );
            CREATE TABLE characters (
                id TEXT NOT NULL,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                avatar TEXT DEFAULT '',
                data TEXT DEFAULT '{}',
                prompt TEXT DEFAULT '',
                is_hidden INTEGER DEFAULT 0,
                is_official_source INTEGER DEFAULT 0,
                PRIMARY KEY (user_id, id)
            );
            CREATE TABLE conversations (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                character_id TEXT NOT NULL,
                title TEXT DEFAULT '',
                context_summary TEXT DEFAULT '',
                is_hidden INTEGER DEFAULT 0,
                updated_at INTEGER DEFAULT 0
            );
            CREATE TABLE messages (
                id TEXT PRIMARY KEY,
                message_id TEXT,
                conversation_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                timestamp INTEGER DEFAULT 0,
                sequence_number INTEGER DEFAULT 0,
                is_hidden INTEGER DEFAULT 0,
                deleted_at INTEGER DEFAULT NULL,
                speaker_character_id TEXT DEFAULT NULL,
                speaker_name TEXT DEFAULT NULL,
                speaker_avatar TEXT DEFAULT NULL,
                system_instruction TEXT DEFAULT NULL
            );
            CREATE TABLE normal_character_lifecycle (
                username TEXT NOT NULL,
                character_id TEXT NOT NULL,
                conversation_id TEXT NOT NULL,
                state TEXT NOT NULL DEFAULT 'alive',
                death_message_id TEXT DEFAULT ''
            );
            INSERT INTO users (id, username) VALUES (1, 'alice');
            INSERT INTO users (id, username) VALUES (2, 'bob');
            INSERT INTO characters (id, user_id, name, avatar) VALUES
                ('pinkie_pie__u_1', 1, '碧琪', 'pinkie.png'),
                ('marble_pie__u_1', 1, '玉琪派', 'marble.png'),
                ('maud_pie__u_1', 1, '莫德派', 'maud.png');
            INSERT INTO conversations (id, user_id, character_id, title, is_hidden)
                VALUES ('conv_1', 1, 'pinkie_pie__u_1', '糖果屋聊天', 0);
            INSERT INTO messages (id, message_id, conversation_id, role, content, timestamp, sequence_number)
                VALUES ('u1', 'u1', 'conv_1', 'user', '@玉琪派 一起吃点心吧', 1000, 0);
            INSERT INTO messages (id, message_id, conversation_id, role, content, timestamp, sequence_number, speaker_character_id, speaker_name)
                VALUES ('a1', 'a1', 'conv_1', 'assistant', '嗯……好呀。', 1001, 1, 'marble_pie__u_1', '玉琪派');
            """
        )
    return db_path


class _FakeDB:
    def __init__(self, db_path: Path):
        self.db_path = str(db_path)

    async def init(self):
        return None

    async def _get_user_id(self, conn, username):
        async with conn.execute("SELECT id FROM users WHERE username = ?", (username,)) as cur:
            row = await cur.fetchone()
        return int(row[0]) if row else None

    async def resolve_character_id_alias(self, conn, user_id, character_id):
        return character_id


def _parse_sse_events(body: str) -> list[dict]:
    events = []
    for line in body.splitlines():
        if line.startswith("data:"):
            raw = line[5:].strip()
            if raw and raw != "[DONE]":
                events.append(json.loads(raw))
    return events


# ==================== 1. Session CRUD & Lifecycle ====================

def test_session_crud_activation_add_remove_and_auto_dissolve(tmp_path):
    db_path = _init_temp_db(tmp_path)

    # Inactive by default before any @guest
    assert not is_temp_group_active(db_path, "alice", "pinkie_pie__u_1", "conv_1")
    wire = read_temp_group_for_user(db_path, "alice", "pinkie_pie__u_1", "conv_1")
    assert wire == {
        "active": False,
        "should_auto_continue": False,
        "participants": [],
        "auto_continue_count": 0,
        "max_auto_continue": DEFAULT_MAX_AUTO_CONTINUE,
    }
    # Other user cannot read alice's conversation
    assert read_temp_group_for_user(db_path, "bob", "pinkie_pie__u_1", "conv_1") is None

    # Activate on @marble_pie__u_1
    sess = activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        primary_name="碧琪",
        guest_participants=[{"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False}],
    )
    assert sess is not None and sess["active"] is True
    assert sess["participants"] == [
        {"character_id": "pinkie_pie__u_1", "name": "碧琪", "is_primary": True},
        {"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False},
    ]
    assert is_temp_group_active(db_path, "alice", "pinkie_pie__u_1", "conv_1")

    # Add a second guest @maud_pie__u_1
    sess2 = activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        primary_name="碧琪",
        guest_participants=[{"character_id": "maud_pie__u_1", "name": "莫德派", "is_primary": False}],
    )
    assert len(sess2["participants"]) == 3
    assert [p["character_id"] for p in sess2["participants"]] == [
        "pinkie_pie__u_1",
        "marble_pie__u_1",
        "maud_pie__u_1",
    ]

    # Record speaker turns & check consecutive + silent counters
    s = record_speaker_turn(db_path, "alice", "pinkie_pie__u_1", "conv_1", "marble_pie__u_1", increment_auto_continue=True)
    assert s["last_speaker_id"] == "marble_pie__u_1"
    assert s["consecutive_speaker_id"] == "marble_pie__u_1"
    assert s["consecutive_turns"] == 1
    assert s["auto_continue_count"] == 1
    assert s["silent_turns"]["marble_pie__u_1"] == 0
    assert s["silent_turns"]["pinkie_pie__u_1"] == 1
    assert s["silent_turns"]["maud_pie__u_1"] == 1

    s = record_speaker_turn(db_path, "alice", "pinkie_pie__u_1", "conv_1", "marble_pie__u_1", increment_auto_continue=True)
    assert s["consecutive_turns"] == 2
    assert s["auto_continue_count"] == 2
    assert s["silent_turns"]["pinkie_pie__u_1"] == 2

    # Remove 1 of 2 guests -> stays active with 2 participants
    after_one, removed, auto_dissolved = remove_participants(
        db_path, "alice", "pinkie_pie__u_1", "conv_1", ["maud_pie__u_1"]
    )
    assert auto_dissolved is False
    assert [r["character_id"] for r in removed] == ["maud_pie__u_1"]
    assert after_one["active"] is True
    assert len(after_one["participants"]) == 2

    # Remove last guest -> only primary remains -> auto-dissolve
    after_last, removed2, auto_dissolved2 = remove_participants(
        db_path, "alice", "pinkie_pie__u_1", "conv_1", ["marble_pie__u_1"]
    )
    assert auto_dissolved2 is True
    assert [r["character_id"] for r in removed2] == ["marble_pie__u_1"]
    assert after_last["active"] is False
    assert after_last["participants"] == []
    assert not is_temp_group_active(db_path, "alice", "pinkie_pie__u_1", "conv_1")


# ==================== 2. Deterministic Scoring Math ====================

def test_deterministic_scoring_clamp_penalties_freshness_threshold_and_cap():
    session = {
        "character_id": "p",
        "participants": [
            {"character_id": "p", "name": "碧琪", "is_primary": True},
            {"character_id": "g1", "name": "玉琪派", "is_primary": False},
            {"character_id": "g2", "name": "莫德派", "is_primary": False},
        ],
        "last_speaker_id": "p",
        "consecutive_speaker_id": "p",
        "consecutive_turns": 1,
        "silent_turns": {"p": 0, "g1": 1, "g2": 2},
        "auto_continue_count": 0,
        "max_auto_continue": 10,
    }
    raw = {
        "scene_changed": False,
        "dissolve": False,
        "dissolve_reason": "",
        "leaving_character_ids": [],
        "not_following_character_ids": [],
        "scores": {
            "p": {"score": 15, "reason": "over clamp"},    # clamp 10 -> -4 = 6
            "g1": {"score": -3, "reason": "under clamp"},  # clamp 0 -> 0
            "g2": {"score": 9, "reason": "silent bonus"},  # 9 + 1 = 10
        },
        "pause_for_user": False,
    }
    d1 = evaluate_arbiter_decision(raw, session, event_kind="character_turn", primary_character_id="p")
    assert d1["raw_scores"] == {"p": 10, "g1": 0, "g2": 9}
    assert d1["adjusted_scores"] == {"p": 6, "g1": 0, "g2": 10}
    assert d1["selected_speaker_id"] == "g2"
    assert d1["should_auto_continue"] is True

    # Consecutive turns >= 2 -> -7 penalty (10 - 7 = 3 < 5 -> below threshold!)
    session["consecutive_turns"] = 2
    raw2 = {
        **raw,
        "scores": {
            "p": {"score": 10, "reason": "monopoly"},   # 10 - 7 = 3
            "g1": {"score": 4, "reason": "low"},        # 4 < 5
            "g2": {"score": 3, "reason": "low+bonus"},  # 3 + 1 = 4 < 5
        },
    }
    d2 = evaluate_arbiter_decision(raw2, session, event_kind="character_turn", primary_character_id="p")
    assert d2["adjusted_scores"] == {"p": 3, "g1": 4, "g2": 4}
    assert d2["selected_speaker_id"] is None
    assert d2["should_auto_continue"] is False

    # Freshness bonus clamped at 10 (10 + 1 -> 10)
    raw3 = {**raw, "scores": {"p": {"score": 0}, "g1": {"score": 0}, "g2": {"score": 10}}}
    d3 = evaluate_arbiter_decision(raw3, session, event_kind="character_turn", primary_character_id="p")
    assert d3["adjusted_scores"]["g2"] == 10
    assert d3["selected_speaker_id"] == "g2"

    # pause_for_user == True:
    # (a) on character_turn, another participant with strong score (>= 6) overrides soft pause_for_user
    raw_pause_high = {**raw3, "pause_for_user": True}
    d_pause_override = evaluate_arbiter_decision(raw_pause_high, session, event_kind="character_turn", primary_character_id="p")
    assert d_pause_override["selected_speaker_id"] == "g2"
    assert d_pause_override["should_auto_continue"] is True

    # (b) on character_turn, low score (< 6) or last_speaker honors pause_for_user
    raw_pause_low = {**raw, "scores": {"p": {"score": 0}, "g1": {"score": 5}, "g2": {"score": 4}}, "pause_for_user": True}
    d_pause_low = evaluate_arbiter_decision(raw_pause_low, session, event_kind="character_turn", primary_character_id="p")
    assert d_pause_low["selected_speaker_id"] is None
    assert d_pause_low["should_auto_continue"] is False

    # (c) on user_message, pause_for_user ALWAYS stops even with high score
    d_pause_user = evaluate_arbiter_decision(raw_pause_high, session, event_kind="user_message", primary_character_id="p")
    assert d_pause_user["selected_speaker_id"] is None
    assert d_pause_user["should_auto_continue"] is False

    # Safety cap at 10 consecutive auto-continue turns
    session_cap = {**session, "auto_continue_count": 10, "max_auto_continue": 10}
    d_cap = evaluate_arbiter_decision(raw3, session_cap, event_kind="character_turn", primary_character_id="p")
    assert d_cap["cap_reached"] is True
    assert d_cap["selected_speaker_id"] is None
    assert d_cap["should_auto_continue"] is False


# ==================== 3. Scene-Change Continuity Judgment ====================

def test_scene_change_companion_follows_vs_leaves_behind_vs_primary_stays_behind(tmp_path):
    session = {
        "character_id": "pinkie_pie__u_1",
        "participants": [
            {"character_id": "pinkie_pie__u_1", "name": "碧琪", "is_primary": True},
            {"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False},
        ],
        "last_speaker_id": "",
        "consecutive_speaker_id": "",
        "consecutive_turns": 0,
        "silent_turns": {"pinkie_pie__u_1": 0, "marble_pie__u_1": 0},
        "auto_continue_count": 0,
        "max_auto_continue": 10,
    }

    # (a) Companion follows -> stays active
    d_follow = evaluate_arbiter_decision(
        {
            "scene_changed": True,
            "dissolve": False,
            "not_following_character_ids": [],
            "leaving_character_ids": [],
            "scores": {"pinkie_pie__u_1": {"score": 8}, "marble_pie__u_1": {"score": 7}},
            "pause_for_user": False,
        },
        session,
        event_kind="user_message",
        primary_character_id="pinkie_pie__u_1",
    )
    assert d_follow["dissolved"] is False
    assert d_follow["departing_ids"] == []
    assert d_follow["selected_speaker_id"] == "pinkie_pie__u_1"

    # (b) Guest did not follow -> guest removed -> auto-dissolve
    d_leave = evaluate_arbiter_decision(
        {
            "scene_changed": True,
            "dissolve": False,
            "not_following_character_ids": ["marble_pie__u_1"],
            "leaving_character_ids": [],
            "scores": {"pinkie_pie__u_1": {"score": 8}, "marble_pie__u_1": {"score": 0}},
            "pause_for_user": False,
        },
        session,
        event_kind="user_message",
        primary_character_id="pinkie_pie__u_1",
    )
    assert d_leave["departing_ids"] == ["marble_pie__u_1"]
    assert d_leave["auto_dissolved"] is True
    assert d_leave["dissolved"] is True
    assert [p["character_id"] for p in d_leave["remaining_participants"]] == ["pinkie_pie__u_1"]

    # (c) User leaves specifically with guest; primary does NOT follow -> auto-dissolve, guest remains to reply
    d_split = evaluate_arbiter_decision(
        {
            "scene_changed": True,
            "dissolve": False,
            "not_following_character_ids": ["pinkie_pie__u_1"],
            "leaving_character_ids": [],
            "scores": {"pinkie_pie__u_1": {"score": 0}, "marble_pie__u_1": {"score": 9}},
            "pause_for_user": False,
        },
        session,
        event_kind="user_message",
        primary_character_id="pinkie_pie__u_1",
    )
    assert d_split["auto_dissolved"] is True
    assert d_split["dissolved"] is True
    assert [p["character_id"] for p in d_split["remaining_participants"]] == ["marble_pie__u_1"]

    # Also verify full route_unmentioned_user_message_in_temp_group handles (c) cleanly without crashing
    db_path = _init_temp_db(tmp_path)
    activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        primary_name="碧琪",
        guest_participants=[{"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False}],
    )
    req = ChatRequest(
        username="alice",
        character_id="pinkie_pie__u_1",
        conversation_id="conv_1",
        mode="normal",
        messages=[ChatMessage(role="user", content="（我带着玉琪离开了方糖屋，去集市上买东西）", message_id="u2")],
    )

    async def fake_arbiter(**kwargs):
        return {
            "scene_changed": True,
            "dissolve": False,
            "dissolve_reason": "",
            "leaving_character_ids": [],
            "not_following_character_ids": ["pinkie_pie__u_1"],
            "scores": {"pinkie_pie__u_1": {"score": 0}, "marble_pie__u_1": {"score": 9}},
            "pause_for_user": False,
        }

    orig = temp_group_continue.run_temp_group_arbiter
    temp_group_continue.run_temp_group_arbiter = fake_arbiter
    try:
        routing = asyncio.run(
            temp_group_continue.route_unmentioned_user_message_in_temp_group(
                req,
                username="alice",
                character_id="pinkie_pie__u_1",
                conversation_id="conv_1",
                db_path=db_path,
            )
        )
    finally:
        temp_group_continue.run_temp_group_arbiter = orig

    assert routing["action"] == "route"
    assert routing["reply_ids"] == ["marble_pie__u_1"]
    assert not is_temp_group_active(db_path, "alice", "pinkie_pie__u_1", "conv_1")
    pre = getattr(req, "_temp_group_pre_events", [])
    assert [e["notice_kind"] for e in pre] == ["temp_group_leave", "temp_group_dissolved"]


# ==================== 4. User Language Dissolve Command ====================

def test_user_language_dissolve_command_emits_notice_and_inactive_state_without_no_reply(tmp_path, monkeypatch):
    db_path = _init_temp_db(tmp_path)
    activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        primary_name="碧琪",
        guest_participants=[{"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False}],
    )

    async def fake_arbiter(**kwargs):
        return {
            "scene_changed": False,
            "dissolve": True,
            "dissolve_reason": "user_dissolved",
            "leaving_character_ids": [],
            "not_following_character_ids": [],
            "scores": {"pinkie_pie__u_1": {"score": 0}, "marble_pie__u_1": {"score": 0}},
            "pause_for_user": True,
        }

    async def fake_persist(*args, **kwargs):
        return True, "", None

    async def fake_release():
        return None

    async def noop(*args, **kwargs):
        return []

    monkeypatch.setattr(temp_group_continue, "run_temp_group_arbiter", fake_arbiter)
    from Backend.chat_modules import runtime
    monkeypatch.setattr(runtime, "run_conversation_persistence", fake_persist)
    from Backend.chat_modules.service_impl import chat_request_helpers

    req = ChatRequest(
        username="alice",
        character_id="pinkie_pie__u_1",
        conversation_id="conv_1",
        mode="normal",
        messages=[ChatMessage(role="user", content="先聊到这，大家散了吧，解散群聊", message_id="u_dissolve")],
    )
    req._normal_autonomous_harness_requested = True
    resp = asyncio.run(
        chat_request_helpers.handle_requested_normal_reply_speakers_if_needed(
            req,
            "android",
            "tok",
            {},
            True,
            fake_release,
            "alice",
            "pinkie_pie__u_1",
            "android",
            SimpleNamespace(DB_PATH=str(db_path), model_manager=SimpleNamespace()),
            temp_group_continue.logger,
            lambda r: [],
            noop,
            noop,
            noop,
            lambda r, ids: ids,
            None,
        )
    )
    assert isinstance(resp, JSONResponse)
    events = json.loads(resp.body)["events"]
    types = [e.get("type") for e in events]
    assert "no_reply" not in types
    assert "system_notice" in types
    notice = next(e for e in events if e.get("type") == "system_notice")
    assert notice["notice_kind"] == "temp_group_dissolved"
    assert notice["notice_text"]
    tg = next(e for e in events if e.get("type") == "temp_group_state")
    assert tg["active"] is False and tg["should_auto_continue"] is False
    assert types[-1] == "done"
    assert not is_temp_group_active(db_path, "alice", "pinkie_pie__u_1", "conv_1")


# ==================== 5. Character Self-Exit & Auto-Dissolve ====================

def test_character_self_exit_emits_leave_and_auto_dissolves_when_only_primary_remains(tmp_path, monkeypatch):
    # Departure MUST be judged semantically by the model arbiter — no keyword/regex cue helper.
    assert not hasattr(temp_group_arbiter, "has_departure_cue")
    assert not hasattr(temp_group_arbiter, "_DEPARTURE_CUE_RE")

    db_path = _init_temp_db(tmp_path)
    fake_db = _FakeDB(db_path)
    from Backend import db as db_pkg, websocket as ws_mod
    from Backend.db import conversations_dao
    from Backend.routes import auth as auth_route

    monkeypatch.setattr(db_pkg, "get_database", lambda: fake_db)
    monkeypatch.setattr(temp_group_session, "resolve_db_path", lambda p=None: str(p or db_path))
    monkeypatch.setattr(temp_group_continue, "resolve_db_path", lambda p=None: str(p or db_path))

    async def verify_token(token: str):
        return "alice"

    monkeypatch.setattr(auth_route, "auth_token_verify", verify_token)

    async def fake_load_convs(self, username, character_id):
        return [{
            "id": "conv_1",
            "messages": [
                {"message_id": "u1", "role": "user", "content": "@玉琪派 你还在这吗", "sequence_number": 0},
                {
                    "message_id": "a_exit",
                    "role": "assistant",
                    "content": "那我就先动身了，家里还有事情要处理。",
                    "speaker_character_id": "marble_pie__u_1",
                    "speaker_name": "玉琪派",
                    "sequence_number": 1,
                },
            ],
        }]

    monkeypatch.setattr(conversations_dao.ConversationsDAO, "load_conversations", fake_load_convs)

    class _FakeMembership:
        async def check_daily_quota(self, username):
            return {"allowed": True, "remaining": 99, "limit": 100}

    monkeypatch.setattr(db_pkg, "get_membership_dao", lambda: _FakeMembership())

    async def noop(*args, **kwargs):
        return None

    monkeypatch.setattr(ws_mod.manager, "broadcast_to_user", noop)

    activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        primary_name="碧琪",
        guest_participants=[{"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False}],
    )

    async def fake_arbiter(**kwargs):
        return {
            "scene_changed": False,
            "dissolve": False,
            "dissolve_reason": "",
            "leaving_character_ids": ["marble_pie__u_1"],
            "not_following_character_ids": [],
            "scores": {"pinkie_pie__u_1": {"score": 6}, "marble_pie__u_1": {"score": 0}},
            "pause_for_user": False,
        }

    monkeypatch.setattr(temp_group_continue, "run_temp_group_arbiter", fake_arbiter)

    resp = asyncio.run(
        handle_temp_group_continue_request(
            GroupContinueRequest(
                character_id="pinkie_pie__u_1",
                conversation_id="conv_1",
                client_id="android",
                last_message_id="a_exit",
                mode="normal",
                reentered=False,
            ),
            x_client_id="android",
            x_chat_auth="valid-token",
            active_model={"model_name": "synthetic"},
            use_json_protocol=True,
        )
    )
    assert isinstance(resp, JSONResponse)
    events = json.loads(resp.body)["events"]
    assert [e["type"] for e in events] == ["system_notice", "system_notice", "temp_group_state", "done"]
    assert events[0]["notice_kind"] == "temp_group_leave"
    assert "玉琪派" in events[0]["notice_text"]
    assert events[1]["notice_kind"] == "temp_group_dissolved"
    assert events[2]["active"] is False and events[2]["should_auto_continue"] is False
    assert not is_temp_group_active(db_path, "alice", "pinkie_pie__u_1", "conv_1")

    # Primary character leaving a 3-character group MUST also auto-dissolve immediately.
    primary_leave_eval = evaluate_arbiter_decision(
        {
            "scene_changed": False,
            "dissolve": False,
            "dissolve_reason": "",
            "leaving_character_ids": ["pinkie_pie__u_1"],
            "not_following_character_ids": [],
            "scores": {"marble_pie__u_1": {"score": 8}, "maud_pie__u_1": {"score": 7}},
            "pause_for_user": False,
        },
        {
            "character_id": "pinkie_pie__u_1",
            "participants": [
                {"character_id": "pinkie_pie__u_1", "name": "碧琪", "is_primary": True},
                {"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False},
                {"character_id": "maud_pie__u_1", "name": "莫德派", "is_primary": False},
            ],
            "last_speaker_id": "pinkie_pie__u_1",
            "consecutive_speaker_id": "pinkie_pie__u_1",
            "consecutive_turns": 1,
            "silent_turns": {},
            "auto_continue_count": 2,
            "max_auto_continue": 10,
        },
        event_kind="character_turn",
        primary_character_id="pinkie_pie__u_1",
    )
    assert primary_leave_eval["dissolved"] is True
    assert primary_leave_eval["auto_dissolved"] is True
    assert primary_leave_eval["should_auto_continue"] is False


def test_dissolution_boundary_rules_arbiter_and_session(tmp_path):
    """Explicit boundary matrix for deterministic dissolution:
    1. 4-person chat (primary + 2 guests + user), 1 guest leaves -> 3 people remain (> 2), stays active.
    2. 3-person chat (primary + 1 guest + user), 1 guest leaves -> 2 people remain (<= 2), auto-dissolves.
    3. 4-person chat (primary + 2 guests + user), primary leaves -> auto-dissolves even though 2 guests remain.
    """
    three_ai_participants = [
        {"character_id": "pinkie_pie__u_1", "name": "碧琪", "is_primary": True},
        {"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False},
        {"character_id": "maud_pie__u_1", "name": "莫德派", "is_primary": False},
    ]
    two_ai_participants = three_ai_participants[:2]

    # Case 1: 4-person chat, 1 guest leaves -> remaining [primary, marble] + user (3 > 2) -> stays active
    d_guest_leaves_4p = evaluate_arbiter_decision(
        {
            "scene_changed": False,
            "dissolve": False,
            "dissolve_reason": "",
            "leaving_character_ids": ["maud_pie__u_1"],
            "not_following_character_ids": [],
            "scores": {
                "pinkie_pie__u_1": {"score": 7},
                "marble_pie__u_1": {"score": 6},
                "maud_pie__u_1": {"score": 0},
            },
            "pause_for_user": False,
        },
        {
            "character_id": "pinkie_pie__u_1",
            "participants": three_ai_participants,
            "last_speaker_id": "maud_pie__u_1",
            "consecutive_speaker_id": "maud_pie__u_1",
            "consecutive_turns": 1,
            "silent_turns": {"pinkie_pie__u_1": 1, "marble_pie__u_1": 1, "maud_pie__u_1": 0},
            "auto_continue_count": 1,
            "max_auto_continue": 10,
        },
        event_kind="character_turn",
        primary_character_id="pinkie_pie__u_1",
    )
    assert d_guest_leaves_4p["leaving_ids"] == ["maud_pie__u_1"]
    assert d_guest_leaves_4p["auto_dissolved"] is False
    assert d_guest_leaves_4p["dissolved"] is False
    assert [p["character_id"] for p in d_guest_leaves_4p["remaining_participants"]] == [
        "pinkie_pie__u_1",
        "marble_pie__u_1",
    ]
    assert d_guest_leaves_4p["should_auto_continue"] is True
    assert d_guest_leaves_4p["selected_speaker_id"] == "pinkie_pie__u_1"

    # Case 2: 3-person chat, 1 guest leaves -> remaining [primary] + user (2 <= 2) -> auto-dissolves
    d_guest_leaves_3p = evaluate_arbiter_decision(
        {
            "scene_changed": False,
            "dissolve": False,
            "dissolve_reason": "",
            "leaving_character_ids": ["marble_pie__u_1"],
            "not_following_character_ids": [],
            "scores": {"pinkie_pie__u_1": {"score": 8}, "marble_pie__u_1": {"score": 0}},
            "pause_for_user": False,
        },
        {
            "character_id": "pinkie_pie__u_1",
            "participants": two_ai_participants,
            "last_speaker_id": "marble_pie__u_1",
            "consecutive_speaker_id": "marble_pie__u_1",
            "consecutive_turns": 1,
            "silent_turns": {"pinkie_pie__u_1": 1, "marble_pie__u_1": 0},
            "auto_continue_count": 1,
            "max_auto_continue": 10,
        },
        event_kind="character_turn",
        primary_character_id="pinkie_pie__u_1",
    )
    assert d_guest_leaves_3p["leaving_ids"] == ["marble_pie__u_1"]
    assert d_guest_leaves_3p["auto_dissolved"] is True
    assert d_guest_leaves_3p["dissolved"] is True
    assert [p["character_id"] for p in d_guest_leaves_3p["remaining_participants"]] == ["pinkie_pie__u_1"]
    assert d_guest_leaves_3p["should_auto_continue"] is False
    assert d_guest_leaves_3p["selected_speaker_id"] is None

    # Case 3: 4-person chat, primary leaves -> auto-dissolves immediately even with 2 guests remaining
    d_primary_leaves_4p = evaluate_arbiter_decision(
        {
            "scene_changed": False,
            "dissolve": False,
            "dissolve_reason": "",
            "leaving_character_ids": ["pinkie_pie__u_1"],
            "not_following_character_ids": [],
            "scores": {
                "pinkie_pie__u_1": {"score": 0},
                "marble_pie__u_1": {"score": 9},
                "maud_pie__u_1": {"score": 8},
            },
            "pause_for_user": False,
        },
        {
            "character_id": "pinkie_pie__u_1",
            "participants": three_ai_participants,
            "last_speaker_id": "pinkie_pie__u_1",
            "consecutive_speaker_id": "pinkie_pie__u_1",
            "consecutive_turns": 1,
            "silent_turns": {"pinkie_pie__u_1": 0, "marble_pie__u_1": 1, "maud_pie__u_1": 1},
            "auto_continue_count": 1,
            "max_auto_continue": 10,
        },
        event_kind="character_turn",
        primary_character_id="pinkie_pie__u_1",
    )
    assert d_primary_leaves_4p["leaving_ids"] == ["pinkie_pie__u_1"]
    assert d_primary_leaves_4p["auto_dissolved"] is True
    assert d_primary_leaves_4p["dissolved"] is True
    assert [p["character_id"] for p in d_primary_leaves_4p["remaining_participants"]] == [
        "marble_pie__u_1",
        "maud_pie__u_1",
    ]
    assert d_primary_leaves_4p["should_auto_continue"] is False
    assert d_primary_leaves_4p["selected_speaker_id"] is None

    # Verify matching persistence behavior in remove_participants() across all 3 cases
    db_path = _init_temp_db(tmp_path)
    # 1) 4-person chat, 1 guest leaves -> stays active
    activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        primary_name="碧琪",
        guest_participants=[
            {"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False},
            {"character_id": "maud_pie__u_1", "name": "莫德派", "is_primary": False},
        ],
    )
    s1, rem1, auto1 = remove_participants(db_path, "alice", "pinkie_pie__u_1", "conv_1", ["maud_pie__u_1"])
    assert auto1 is False
    assert [r["character_id"] for r in rem1] == ["maud_pie__u_1"]
    assert s1["active"] is True
    assert [p["character_id"] for p in s1["participants"]] == ["pinkie_pie__u_1", "marble_pie__u_1"]

    # 2) Now 3-person chat, remaining guest leaves -> auto-dissolves
    s2, rem2, auto2 = remove_participants(db_path, "alice", "pinkie_pie__u_1", "conv_1", ["marble_pie__u_1"])
    assert auto2 is True
    assert [r["character_id"] for r in rem2] == ["marble_pie__u_1"]
    assert s2["active"] is False
    assert s2["participants"] == []

    # 3) Re-activate 4-person chat, primary leaves -> auto-dissolves even though 2 guests remain
    activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        primary_name="碧琪",
        guest_participants=[
            {"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False},
            {"character_id": "maud_pie__u_1", "name": "莫德派", "is_primary": False},
        ],
    )
    s3, rem3, auto3 = remove_participants(db_path, "alice", "pinkie_pie__u_1", "conv_1", ["pinkie_pie__u_1"])
    assert auto3 is True
    assert [r["character_id"] for r in rem3] == ["pinkie_pie__u_1"]
    assert s3["active"] is False
    assert s3["participants"] == []


# ==================== 6. HTTP Endpoint Contracts & Reentered Reset ====================

def test_status_and_group_continue_endpoint_contracts_and_reentered_reset(tmp_path, monkeypatch):
    db_path = _init_temp_db(tmp_path)
    fake_db = _FakeDB(db_path)

    from Backend import config as backend_config
    from Backend.routes import auth as auth_route, chat as chat_route, status as status_route
    from Backend.db import conversations_dao
    from Backend import db as db_pkg
    from Backend import websocket as ws_mod

    monkeypatch.setattr(backend_config, "DB_PATH", str(db_path))
    monkeypatch.setattr(db_pkg, "get_database", lambda: fake_db)
    monkeypatch.setattr(temp_group_session, "resolve_db_path", lambda p=None: str(p or db_path))
    monkeypatch.setattr(temp_group_continue, "resolve_db_path", lambda p=None: str(p or db_path))

    async def verify_token(token: str):
        return "alice" if token == "valid-token" else None

    monkeypatch.setattr(auth_route, "auth_token_verify", verify_token)
    monkeypatch.setattr(chat_route.model_manager, "get_active_model", lambda: {"model_name": "synthetic"})

    async def fake_load_convs(self, username, character_id):
        with sqlite3.connect(db_path) as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute(
                "SELECT message_id, role, content, timestamp, sequence_number, speaker_character_id, speaker_name, is_hidden, system_instruction "
                "FROM messages WHERE conversation_id='conv_1' ORDER BY sequence_number ASC"
            ).fetchall()
        return [{"id": "conv_1", "messages": [dict(r) for r in rows]}]

    monkeypatch.setattr(conversations_dao.ConversationsDAO, "load_conversations", fake_load_convs)

    class _FakeMembership:
        async def check_daily_quota(self, username):
            return {"allowed": True, "remaining": 99, "limit": 100}

    monkeypatch.setattr(db_pkg, "get_membership_dao", lambda: _FakeMembership())

    async def noop(*args, **kwargs):
        return None

    monkeypatch.setattr(ws_mod.manager, "broadcast_to_user", noop)

    app = FastAPI()
    app.include_router(status_route.router)
    app.include_router(chat_route.router)
    client = TestClient(app)

    # 6a. GET /api/conversation/temp-group -> 401 without auth
    assert client.get("/api/conversation/temp-group?character_id=pinkie_pie__u_1&conversation_id=conv_1").status_code == 401

    # 6b. GET /api/conversation/temp-group -> 404 unknown conversation
    assert client.get(
        "/api/conversation/temp-group?character_id=pinkie_pie__u_1&conversation_id=missing",
        headers={"X-Chat-Auth": "valid-token"},
    ).status_code == 404

    # 6c. GET /api/conversation/temp-group -> 200 inactive before activation
    r0 = client.get(
        "/api/conversation/temp-group?character_id=pinkie_pie__u_1&conversation_id=conv_1",
        headers={"X-Chat-Auth": "valid-token"},
    )
    assert r0.status_code == 200
    assert r0.json()["active"] is False

    # 6d. POST /api/chat/group-continue when inactive -> emits temp_group_state(active=False) + done (no error)
    r_inactive = client.post(
        "/api/chat/group-continue",
        headers={"X-Chat-Auth": "valid-token", "Accept": "text/event-stream"},
        json={
            "character_id": "pinkie_pie__u_1",
            "conversation_id": "conv_1",
            "client_id": "android",
            "last_message_id": "a1",
            "mode": "normal",
            "reentered": False,
        },
    )
    assert r_inactive.status_code == 200
    ev_inactive = _parse_sse_events(r_inactive.text)
    assert ev_inactive[0]["type"] == "temp_group_state"
    assert ev_inactive[0]["active"] is False
    assert ev_inactive[0]["should_auto_continue"] is False
    assert ev_inactive[-1]["type"] == "done"

    # 6e. Activate & hit 10-turn cap -> reentered=False stops immediately; reentered=True resets count & continues!
    activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        primary_name="碧琪",
        guest_participants=[{"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False}],
    )
    for _ in range(10):
        record_speaker_turn(db_path, "alice", "pinkie_pie__u_1", "conv_1", "marble_pie__u_1", increment_auto_continue=True)

    r_capped = client.post(
        "/api/chat/group-continue",
        headers={"X-Chat-Auth": "valid-token", "Accept": "text/event-stream"},
        json={
            "character_id": "pinkie_pie__u_1",
            "conversation_id": "conv_1",
            "client_id": "android",
            "last_message_id": "a1",
            "mode": "normal",
            "reentered": False,
        },
    )
    ev_capped = _parse_sse_events(r_capped.text)
    assert ev_capped[0]["type"] == "temp_group_state"
    assert ev_capped[0]["active"] is True
    assert ev_capped[0]["should_auto_continue"] is False
    assert ev_capped[0]["auto_continue_count"] == 10

    # Now reentered=True resets auto_continue_count to 0 and generates a reply!
    captured_requests = []

    async def fake_arbiter(**kwargs):
        return {
            "scene_changed": False,
            "dissolve": False,
            "dissolve_reason": "",
            "leaving_character_ids": [],
            "not_following_character_ids": [],
            "scores": {"pinkie_pie__u_1": {"score": 9}, "marble_pie__u_1": {"score": 4}},
            "pause_for_user": False,
        }

    async def fake_handle_chat(req, client_id, auth, model, use_json_protocol=False):
        captured_requests.append(req)
        # Ensure no fake user bubble was fabricated!
        assert all(m.message_id in {"u1", "a1"} for m in req.messages)
        assert req._normal_persist_append_only is True
        assert req.reply_character_id == "pinkie_pie__u_1"

        async def _lines():
            yield "data: " + json.dumps({
                "type": "assistant_paragraph",
                "id": "a2",
                "content": "太好啦，我拿了刚出炉的纸杯蛋糕！",
                "index": 0,
                "total": 1,
            }, ensure_ascii=False) + "\n\n"
            yield "data: " + json.dumps({"type": "save_status", "success": True}) + "\n\n"
            yield "data: [DONE]\n\n"

        return StreamingResponse(_lines(), media_type="text/event-stream")

    monkeypatch.setattr(temp_group_continue, "run_temp_group_arbiter", fake_arbiter)
    monkeypatch.setattr(service, "handle_chat_request", fake_handle_chat)

    r_reenter = client.post(
        "/api/chat/group-continue",
        headers={"X-Chat-Auth": "valid-token", "Accept": "text/event-stream"},
        json={
            "character_id": "pinkie_pie__u_1",
            "conversation_id": "conv_1",
            "client_id": "android",
            "last_message_id": "a1",
            "mode": "normal",
            "reentered": True,
        },
    )
    assert r_reenter.status_code == 200
    ev_reenter = _parse_sse_events(r_reenter.text)
    assert len(captured_requests) == 1
    assert any(e.get("type") == "assistant_paragraph" and "纸杯蛋糕" in e.get("content", "") for e in ev_reenter)
    final_tg = [e for e in ev_reenter if e.get("type") == "temp_group_state"][-1]
    assert final_tg["active"] is True
    assert final_tg["should_auto_continue"] is True
    assert final_tg["auto_continue_count"] == 1
    assert final_tg["max_auto_continue"] == 10
    assert ev_reenter[-1]["type"] == "done"

    # GET /api/conversation/temp-group now reflects updated state
    r_status = client.get(
        "/api/conversation/temp-group?character_id=pinkie_pie__u_1&conversation_id=conv_1",
        headers={"X-Chat-Auth": "valid-token"},
    )
    assert r_status.status_code == 200
    data = r_status.json()
    assert data["active"] is True
    assert data["auto_continue_count"] == 1
    assert len(data["participants"]) == 2

    # 6f. POST /api/conversation/temp-group/stop -> 401 without auth
    assert client.post(
        "/api/conversation/temp-group/stop",
        json={"character_id": "pinkie_pie__u_1", "conversation_id": "conv_1"},
    ).status_code == 401

    # 6g. POST /api/conversation/temp-group/stop -> terminates active session & returns inactive TempGroupState
    r_stop = client.post(
        "/api/conversation/temp-group/stop",
        headers={"X-Chat-Auth": "valid-token"},
        json={"character_id": "pinkie_pie__u_1", "conversation_id": "conv_1"},
    )
    assert r_stop.status_code == 200
    assert r_stop.json() == {
        "active": False,
        "should_auto_continue": False,
        "participants": [],
        "auto_continue_count": 0,
        "max_auto_continue": 10,
    }

    # Idempotent: calling stop again when already inactive succeeds cleanly
    r_stop2 = client.post(
        "/api/conversation/temp-group/stop",
        headers={"X-Chat-Auth": "valid-token"},
        json={"character_id": "pinkie_pie__u_1", "conversation_id": "conv_1"},
    )
    assert r_stop2.status_code == 200
    assert r_stop2.json()["active"] is False

    # Subsequent GET returns active=False
    r_after_stop = client.get(
        "/api/conversation/temp-group?character_id=pinkie_pie__u_1&conversation_id=conv_1",
        headers={"X-Chat-Auth": "valid-token"},
    )
    assert r_after_stop.status_code == 200
    assert r_after_stop.json()["active"] is False
    assert r_after_stop.json()["should_auto_continue"] is False

    # Subsequent POST /api/chat/group-continue returns active=False, should_auto_continue=False + done without generating
    before_calls = len(captured_requests)
    r_gc_after_stop = client.post(
        "/api/chat/group-continue",
        headers={"X-Chat-Auth": "valid-token", "Accept": "text/event-stream"},
        json={
            "character_id": "pinkie_pie__u_1",
            "conversation_id": "conv_1",
            "client_id": "android",
            "last_message_id": "a1",
            "mode": "normal",
            "reentered": True,
        },
    )
    assert r_gc_after_stop.status_code == 200
    ev_after_stop = _parse_sse_events(r_gc_after_stop.text)
    assert ev_after_stop[0]["type"] == "temp_group_state"
    assert ev_after_stop[0]["active"] is False
    assert ev_after_stop[0]["should_auto_continue"] is False
    assert ev_after_stop[-1]["type"] == "done"
    assert len(captured_requests) == before_calls


# ==================== 7. Mid-Turn User Interjection Supersedes Group-Continue ====================

def test_mid_turn_user_interjection_supersedes_inflight_group_continue(tmp_path, monkeypatch):
    db_path = _init_temp_db(tmp_path)
    fake_db = _FakeDB(db_path)

    activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        primary_name="碧琪",
        guest_participants=[{"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False}],
    )

    from Backend.routes import auth as auth_route
    from Backend.db import conversations_dao
    from Backend import background_jobs, db as db_pkg, websocket as ws_mod

    monkeypatch.setattr(db_pkg, "get_database", lambda: fake_db)
    monkeypatch.setattr(temp_group_session, "resolve_db_path", lambda p=None: str(p or db_path))
    monkeypatch.setattr(temp_group_continue, "resolve_db_path", lambda p=None: str(p or db_path))
    monkeypatch.setattr(background_jobs, "create_tracked_task", lambda coro, **kw: asyncio.create_task(coro))

    async def verify_token(token):
        return "alice"

    async def fake_load_convs(self, username, character_id):
        return [{"id": "conv_1", "messages": [{"message_id": "u1", "role": "user", "content": "hi", "timestamp": 1}]}]

    class _FakeMembership:
        async def check_daily_quota(self, username):
            return {"allowed": True}

    async def noop(*args, **kwargs):
        return None

    monkeypatch.setattr(auth_route, "auth_token_verify", verify_token)
    monkeypatch.setattr(conversations_dao.ConversationsDAO, "load_conversations", fake_load_convs)
    monkeypatch.setattr(db_pkg, "get_membership_dao", lambda: _FakeMembership())
    monkeypatch.setattr(ws_mod.manager, "broadcast_to_user", noop)
    monkeypatch.setattr(service, "_persist_android_normal_user_delta", noop)

    async def scenario():
        arbiter_started = asyncio.Event()
        arbiter_unblocked = asyncio.Event()

        async def slow_arbiter(**kwargs):
            arbiter_started.set()
            await arbiter_unblocked.wait()
            return {
                "scene_changed": False,
                "dissolve": False,
                "scores": {"pinkie_pie__u_1": {"score": 9}},
                "pause_for_user": False,
            }

        monkeypatch.setattr(temp_group_continue, "run_temp_group_arbiter", slow_arbiter)

        gc_body = GroupContinueRequest(
            character_id="pinkie_pie__u_1",
            conversation_id="conv_1",
            client_id="android",
            last_message_id="u1",
            mode="normal",
        )
        gc_resp = await handle_temp_group_continue_request(
            gc_body, "android", "tok", {"model_name": "synthetic"}, use_json_protocol=False
        )
        gc_events = []

        async def drain_gc():
            async for chunk in gc_resp.body_iterator:
                text = chunk.decode() if isinstance(chunk, bytes) else str(chunk)
                gc_events.extend(_parse_sse_events(text))

        gc_task = asyncio.create_task(drain_gc())
        await asyncio.wait_for(arbiter_started.wait(), timeout=2.0)

        # Verify TempGroupContinueTurn is registered right now
        active = live_turn.active_turn("alice", "pinkie_pie__u_1")
        assert isinstance(active, TempGroupContinueTurn)

        # User sends a new message mid-turn via batch_intake!
        user_handled = []

        async def user_handler(req, client_id, auth, model, use_json_protocol=False):
            user_handled.append(req.messages[-1].content)
            return JSONResponse({"events": [{"type": "assistant_paragraph", "content": "收到！"}, {"type": "save_status", "success": True}, {"type": "done"}]})

        user_req = ChatRequest(
            username="alice",
            character_id="pinkie_pie__u_1",
            conversation_id="conv_1",
            mode="normal",
            messages=[ChatMessage(role="user", content="等等，我有新想法！", message_id="u_interrupt")],
        )
        user_resp = await asyncio.wait_for(
            live_reply_batch.batch_intake(
                user_req, "android", "tok", {"model_name": "synthetic"}, use_json=True, handler=user_handler
            ),
            timeout=3.0,
        )
        await asyncio.wait_for(gc_task, timeout=2.0)

        assert active.superseded is True
        assert any(e.get("type") == "cancelled" for e in gc_events)
        assert not any(e.get("type") == "assistant_paragraph" for e in gc_events)
        assert user_handled == ["等等，我有新想法！"]
        user_events = json.loads(user_resp.body)["events"]
        assert any(e.get("content") == "收到！" for e in user_events)

    asyncio.run(scenario())


# ==================== 8. Suppression of Legacy Handoff & Scheduled Followup ====================

def test_suppresses_legacy_handoff_and_scheduled_followup_when_temp_group_active(tmp_path, monkeypatch):
    db_path = _init_temp_db(tmp_path)
    activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        primary_name="碧琪",
        guest_participants=[{"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False}],
    )
    monkeypatch.setattr(temp_group_session, "resolve_db_path", lambda p=None: str(p or db_path))

    # 8a. BusinessTools does NOT register handoff_reply while temp group is active
    req = ChatRequest(
        username="alice",
        character_id="pinkie_pie__u_1",
        conversation_id="conv_1",
        mode="normal",
        messages=[ChatMessage(role="user", content="聊点啥", message_id="u1")],
    )
    req._normal_enable_stage3_handoff_events = True
    req._temp_group_active_for_turn = True
    tools = autonomous_business.BusinessTools(
        req,
        [{"role": "user", "content": "聊点啥", "message_id": "u1"}],
        SimpleNamespace(description=False),
        SimpleNamespace(enabled=True),
        [{"reply_character_id": "marble_pie__u_1", "name": "玉琪派"}],
    )
    registered = []
    tools.register(lambda name, *a, **kw: registered.append(name))
    assert "handoff_reply" not in registered

    # 8b. autonomous_followup.eligibility returns 'temp_group_active'
    assert autonomous_followup.eligibility(tools) == "temp_group_active"

    # 8c. scheduled_followup._validate_task_still_sendable blocks while temp group is active
    from Backend import scheduled_followup, db as db_pkg
    from Backend import proactive_settings

    fake_db = _FakeDB(db_path)
    monkeypatch.setattr(db_pkg, "get_database", lambda: fake_db)
    monkeypatch.setattr(scheduled_followup, "get_database", lambda: fake_db)

    async def fake_settings(username):
        return SimpleNamespace(enabled=True)

    monkeypatch.setattr(scheduled_followup, "load_proactive_settings", fake_settings)

    validation = asyncio.run(
        scheduled_followup._validate_task_still_sendable({
            "username": "alice",
            "character_id": "pinkie_pie__u_1",
            "conversation_id": "conv_1",
            "source_message_id": "a1",
            "expires_at_ms": 0,
            "created_at_ms": 1000,
        })
    )
    assert validation["ok"] is False
    assert validation["reason"] == "temp_group_active"

    # 8d. _handle_normal_multi_speaker_request suppresses legacy handoff_reply chaining when temp group is active
    called_speakers = []

    async def fake_child_chat(child, *args, **kwargs):
        called_speakers.append(child.reply_character_id)
        return JSONResponse({
            "events": [
                {"type": "assistant_paragraph", "id": "a_g1", "content": "我也觉得不错！", "speaker_character_id": "marble_pie__u_1", "index": 0, "total": 1},
                {"type": "save_status", "success": True},
                {"type": "normal_handoff_request", "reply_character_id": "pinkie_pie__u_1", "reason": "legacy handoff"},
                {"type": "done"},
            ]
        })

    async def allow_handoff(*args, **kwargs):
        return True

    async def fake_release():
        return None

    monkeypatch.setattr(service, "handle_chat_request", fake_child_chat)
    monkeypatch.setattr(service, "_normal_handoff_target_allowed", allow_handoff)
    monkeypatch.setattr(service.manager, "is_active_chat", lambda *a, **kw: True)
    monkeypatch.setattr(temp_group_continue, "resolve_db_path", lambda p=None: str(p or db_path))

    req_multi = ChatRequest(
        username="alice",
        character_id="pinkie_pie__u_1",
        conversation_id="conv_1",
        mode="normal",
        messages=[ChatMessage(role="user", content="@玉琪派 好吃吗", message_id="u_at")],
    )
    req_multi._temp_group_active_for_turn = True
    resp_multi = asyncio.run(
        service._handle_normal_multi_speaker_request(
            request=req_multi,
            reply_character_ids=["marble_pie__u_1"],
            x_client_id="android",
            x_chat_auth="tok",
            active_model={},
            use_json_protocol=True,
            release_lock=fake_release,
        )
    )
    multi_events = json.loads(resp_multi.body)["events"]
    assert called_speakers == ["marble_pie__u_1"]
    assert any(e.get("type") == "temp_group_state" and e.get("active") is True and e.get("should_auto_continue") is True for e in multi_events)


# ==================== 9. Local 12B Arbiter 0 Points + Non-Thought Filter ====================

def test_local_12b_arbiter_charges_zero_points_and_filters_thoughts(monkeypatch):
    captured = {}

    async def fake_complete(payload, timeout_seconds):
        captured["payload"] = payload
        return {
            "choices": [{
                "message": {
                    "content": json.dumps({
                        "scene_changed": False,
                        "dissolve": False,
                        "dissolve_reason": "",
                        "leaving_character_ids": [],
                        "not_following_character_ids": [],
                        "scores": {"p": {"score": 7, "reason": "ok"}},
                        "pause_for_user": False,
                    })
                }
            }]
        }

    # Ensure membership / billing DAO is NEVER touched by arbiter!
    from Backend import db as db_pkg
    def forbidden_billing():
        raise AssertionError("Local 12B arbiter must charge 0 points and never invoke membership billing!")
    monkeypatch.setattr(db_pkg, "get_membership_dao", forbidden_billing)
    monkeypatch.setattr(temp_group_arbiter, "_complete_arbiter", fake_complete)

    msgs = [
        {"role": "user", "content": "普通聊天消息"},
        {"role": "assistant", "content": "普通回复", "speaker_character_id": "p", "speaker_name": "碧琪"},
        {"role": "user", "content": "内心想法", "system_instruction": "thought"},
        {"role": "assistant", "content": "这是绝对私密的内心独白", "speaker_character_id": "p", "speaker_name": "碧琪"},
        {"role": "user", "content": "接下来的可见消息"},
    ]
    cleaned = filter_non_thought_messages(msgs, main_character_id="p", main_name="碧琪")
    assert all("内心独白" not in m["content"] and "内心想法" not in m["content"] for m in cleaned)
    assert len(cleaned) == 3

    res = asyncio.run(
        run_temp_group_arbiter(
            recent_messages=msgs,
            current_scene={"location": "方糖屋"},
            participants=[{"character_id": "p", "name": "碧琪", "is_primary": True}],
            latest_event="user_message",
            last_speaker_id="p",
            main_character_id="p",
            main_name="碧琪",
        )
    )
    assert res["scores"]["p"]["score"] == 7
    payload = captured["payload"]
    assert payload["model"] == ARBITER_MODEL
    assert payload["chat_template_kwargs"] == {"enable_thinking": False}
    assert payload["response_format"] == {"type": "json_object"}
    assert "内心独白" not in payload["messages"][1]["content"]
    assert ARBITER_ENDPOINT.startswith("http://127.0.0.1:18797/")


# ==================== 10. Per-Bubble Cut-In, Multi-@ Single-Opener & Parallel Persona Scoring ====================

def test_per_bubble_cut_in_truncates_db_and_hands_off_without_turn_start_arbiter(tmp_path, monkeypatch):
    db_path = _init_temp_db(tmp_path)
    with sqlite3.connect(db_path) as conn:
        conn.execute(
            "INSERT INTO characters (id, user_id, name, avatar, data, prompt) VALUES (?, 1, ?, ?, ?, ?)",
            (
                "rainbow_dash__u_1",
                "云宝",
                "rd.png",
                json.dumps({"profilePersonality": "急性子、自信、热爱速度与热血表演"}),
                "我是云宝，最爱热血特技表演。",
            ),
        )
        conn.execute(
            "INSERT INTO characters (id, user_id, name, avatar, data, prompt) VALUES (?, 1, ?, ?, ?, ?)",
            (
                "rarity__u_1",
                "珍奇",
                "rarity.png",
                json.dumps({"profilePersonality": "讲究品味、爱面子、坚持优雅格调"}),
                "我是珍奇，最看重高雅品味与礼服茶会。",
            ),
        )
    fake_db = _FakeDB(db_path)
    from Backend import db as db_pkg, websocket as ws_mod
    from Backend.chat_modules.normal_speaker import agent_speaker_context, group_chat_writer_context
    from Backend.db import conversations_dao
    from Backend.routes import auth as auth_route

    monkeypatch.setattr(db_pkg, "get_database", lambda: fake_db)
    monkeypatch.setattr(temp_group_session, "resolve_db_path", lambda p=None: str(p or db_path))
    monkeypatch.setattr(temp_group_continue, "resolve_db_path", lambda p=None: str(p or db_path))

    async def verify_token(token):
        return "alice"

    async def noop(*args, **kwargs):
        return None

    class _FakeMembership:
        async def check_daily_quota(self, username):
            return {"allowed": True, "remaining": 99, "limit": 100}

    monkeypatch.setattr(auth_route, "auth_token_verify", verify_token)
    monkeypatch.setattr(db_pkg, "get_membership_dao", lambda: _FakeMembership())
    monkeypatch.setattr(ws_mod.manager, "broadcast_to_user", noop)

    async def load_convs_from_sqlite(self, username, character_id):
        with sqlite3.connect(db_path) as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute(
                "SELECT message_id, role, content, timestamp, sequence_number, speaker_character_id, speaker_name, is_hidden, system_instruction "
                "FROM messages WHERE conversation_id='conv_1' ORDER BY sequence_number ASC"
            ).fetchall()
        return [{"id": "conv_1", "messages": [dict(r) for r in rows]}]

    monkeypatch.setattr(conversations_dao.ConversationsDAO, "load_conversations", load_convs_from_sqlite)

    activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        primary_name="碧琪",
        guest_participants=[
            {"character_id": "rainbow_dash__u_1", "name": "云宝", "is_primary": False},
            {"character_id": "rarity__u_1", "name": "珍奇", "is_primary": False},
        ],
    )

    # Pre-insert all 4 Rainbow Dash bubbles into SQLite as run_conversation_persistence would.
    bubbles = [
        ("rd_b1", "听我说，明天庆典肯定得来一场超酷的音爆秀！"),
        ("rd_b2", "什么优雅茶会啊，端着小茶杯坐一下午还不闷死大家！"),
        ("rd_b3", "这是第三条未送达气泡，绝不能留在数据库里。"),
        ("rd_b4", "这是第四条未送达气泡，也绝不能留在数据库里。"),
    ]

    async def fake_rd_child(child_req, *args, **kwargs):
        with sqlite3.connect(db_path) as conn:
            for idx, (mid, content) in enumerate(bubbles):
                conn.execute(
                    "INSERT INTO messages (id, message_id, conversation_id, role, content, timestamp, sequence_number, speaker_character_id, speaker_name) "
                    "VALUES (?, ?, 'conv_1', 'assistant', ?, ?, ?, 'rainbow_dash__u_1', '云宝')",
                    (mid, mid, content, 2000 + idx, 10 + idx),
                )
        ds = getattr(child_req, "_normal_delivery_session", None)
        if ds is not None:
            ds.register(child_req, [mid for mid, _ in bubbles], str(db_path))
        events = [
            {
                "type": "assistant_paragraph",
                "id": mid,
                "content": content,
                "index": idx,
                "total": len(bubbles),
                "speaker_character_id": "rainbow_dash__u_1",
                "speaker_name": "云宝",
            }
            for idx, (mid, content) in enumerate(bubbles)
        ]
        events.append({
            "type": "save_status",
            "success": True,
            "assistant_message_ids": [mid for mid, _ in bubbles],
            "assistant_message_id": bubbles[-1][0],
            "assistant_messages": [{"message_id": mid} for mid, _ in bubbles],
        })
        events.append({"type": "done"})
        return JSONResponse({"events": events})

    score_calls = []

    async def fake_bubble_score(**kwargs):
        score_calls.append(list(kwargs["delivered_bubbles"]))
        if len(kwargs["delivered_bubbles"]) == 1:
            # After Bubble 1: other <= current -> Rainbow keeps speaking
            return {
                "scores": {
                    "rainbow_dash__u_1": {"score": 8, "reason": "just started", "hook": ""},
                    "rarity__u_1": {"score": 6, "reason": "listening", "hook": ""},
                    "pinkie_pie__u_1": {"score": 5, "reason": "excited", "hook": ""},
                },
                "cut_in_hook": "",
                "failed_ids": [],
                "succeeded_count": 3,
            }
        # After Bubble 2: Rarity (9) > Rainbow (6) -> IMMEDIATE CUT-IN!
        return {
            "scores": {
                "rainbow_dash__u_1": {"score": 6, "reason": "taunted", "hook": ""},
                "rarity__u_1": {"score": 9, "reason": "insulted tea party", "hook": "云宝说优雅茶会闷死大家"},
                "pinkie_pie__u_1": {"score": 5, "reason": "watching", "hook": ""},
            },
            "cut_in_hook": "",
            "failed_ids": [],
            "succeeded_count": 3,
        }

    monkeypatch.setattr(service, "handle_chat_request", fake_rd_child)
    monkeypatch.setattr(temp_group_continue, "run_temp_group_bubble_score_check", fake_bubble_score)

    req_open = ChatRequest(
        username="alice",
        character_id="pinkie_pie__u_1",
        conversation_id="conv_1",
        mode="normal",
        messages=[ChatMessage(role="user", content="@云宝 @珍奇 明天庆典办茶会还是表演？", message_id="u_debate")],
    )
    req_open._temp_group_active_for_turn = True
    resp_open = asyncio.run(
        service._handle_normal_multi_speaker_request(
            request=req_open,
            reply_character_ids=["rainbow_dash__u_1"],
            x_client_id="android",
            x_chat_auth="valid-token",
            active_model={},
            use_json_protocol=True,
            release_lock=noop,
        )
    )
    open_events = json.loads(resp_open.body)["events"]
    delivered_paras = [e for e in open_events if e.get("type") == "assistant_paragraph"]
    assert [e["id"] for e in delivered_paras] == ["rd_b1", "rd_b2"]
    assert len(score_calls) == 2

    save_evt = next(e for e in open_events if e.get("type") == "save_status")
    assert save_evt["assistant_message_ids"] == ["rd_b1", "rd_b2"]
    assert save_evt["assistant_message_id"] == "rd_b2"

    # CRITICAL PERSISTENCE INVARIANT: rd_b3 & rd_b4 MUST NOT exist in SQLite messages!
    with sqlite3.connect(db_path) as conn:
        stored_rd_ids = [
            r[0]
            for r in conn.execute(
                "SELECT message_id FROM messages WHERE conversation_id='conv_1' AND speaker_character_id='rainbow_dash__u_1' ORDER BY sequence_number ASC"
            ).fetchall()
        ]
    assert stored_rd_ids == ["rd_b1", "rd_b2"]

    # Session persisted pending_interrupter for Rarity
    sess_after_open = get_temp_group_session(db_path, "alice", "pinkie_pie__u_1", "conv_1")
    assert sess_after_open["pending_interrupter"]["speaker_id"] == "rarity__u_1"
    assert sess_after_open["pending_interrupter"]["interrupted_speaker_id"] == "rainbow_dash__u_1"
    assert "茶会" in sess_after_open["pending_interrupter"]["cut_in_hook"]

    tg_evt = next(e for e in open_events if e.get("type") == "temp_group_state")
    assert tg_evt["active"] is True and tg_evt["should_auto_continue"] is True

    # Immediate next POST /api/chat/group-continue MUST consume pending_interrupter WITHOUT calling run_temp_group_arbiter!
    async def forbidden_arbiter(**kwargs):
        raise AssertionError("Turn-start arbiter must be skipped when pending_interrupter is present!")

    captured_rarity_reqs = []

    async def fake_rarity_child(child_req, *args, **kwargs):
        captured_rarity_reqs.append(child_req)
        return JSONResponse({
            "events": [
                {
                    "type": "assistant_paragraph",
                    "id": "rar_b1",
                    "content": "云宝！你居然敢说高雅的茶会闷死大家？！",
                    "index": 0,
                    "total": 1,
                    "speaker_character_id": "rarity__u_1",
                    "speaker_name": "珍奇",
                },
                {"type": "save_status", "success": True, "assistant_message_ids": ["rar_b1"]},
                {"type": "done"},
            ]
        })

    monkeypatch.setattr(temp_group_continue, "run_temp_group_arbiter", forbidden_arbiter)
    monkeypatch.setattr(service, "handle_chat_request", fake_rarity_child)

    gc_resp = asyncio.run(
        handle_temp_group_continue_request(
            GroupContinueRequest(
                character_id="pinkie_pie__u_1",
                conversation_id="conv_1",
                client_id="android",
                last_message_id="rd_b2",
                mode="normal",
            ),
            x_client_id="android",
            x_chat_auth="valid-token",
            active_model={"model_name": "synthetic"},
            use_json_protocol=True,
        )
    )
    gc_events = json.loads(gc_resp.body)["events"]
    assert len(captured_rarity_reqs) == 1
    rar_req = captured_rarity_reqs[0]
    assert rar_req.reply_character_id == "rarity__u_1"
    assert rar_req._temp_group_cut_in_context["interrupted_speaker_id"] == "rainbow_dash__u_1"
    assert "【临时群聊即时插话】" in agent_speaker_context(rar_req)
    assert group_chat_writer_context(rar_req)["cut_in"]["interrupted_speaker"] == "云宝"
    assert any(e.get("type") == "assistant_paragraph" and e.get("id") == "rar_b1" for e in gc_events)

    # pending_interrupter was consumed & cleared
    sess_after_gc = get_temp_group_session(db_path, "alice", "pinkie_pie__u_1", "conv_1")
    assert sess_after_gc["pending_interrupter"] is None
    assert sess_after_gc["last_speaker_id"] == "rarity__u_1"
    assert sess_after_gc["auto_continue_count"] == 1


def test_per_bubble_calm_monologue_delivers_and_persists_all_bubbles_undisturbed(tmp_path, monkeypatch):
    db_path = _init_temp_db(tmp_path)
    monkeypatch.setattr(temp_group_session, "resolve_db_path", lambda p=None: str(p or db_path))
    monkeypatch.setattr(temp_group_continue, "resolve_db_path", lambda p=None: str(p or db_path))

    activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        primary_name="碧琪",
        guest_participants=[{"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False}],
    )

    bubbles = [(f"m_b{i}", f"玉琪轻声细语的第{i}段安静独白。") for i in range(1, 5)]

    async def fake_calm_child(child_req, *args, **kwargs):
        with sqlite3.connect(db_path) as conn:
            for idx, (mid, content) in enumerate(bubbles):
                conn.execute(
                    "INSERT INTO messages (id, message_id, conversation_id, role, content, timestamp, sequence_number, speaker_character_id, speaker_name) "
                    "VALUES (?, ?, 'conv_1', 'assistant', ?, ?, ?, 'marble_pie__u_1', '玉琪派')",
                    (mid, mid, content, 3000 + idx, 20 + idx),
                )
        events = [
            {
                "type": "assistant_paragraph",
                "id": mid,
                "content": content,
                "index": idx,
                "total": len(bubbles),
                "speaker_character_id": "marble_pie__u_1",
                "speaker_name": "玉琪派",
            }
            for idx, (mid, content) in enumerate(bubbles)
        ]
        events.append({"type": "save_status", "success": True, "assistant_message_ids": [m for m, _ in bubbles]})
        events.append({"type": "done"})
        return JSONResponse({"events": events})

    async def calm_scores(**kwargs):
        return {
            "scores": {
                "marble_pie__u_1": {"score": 8, "reason": "calm monologue", "hook": ""},
                "pinkie_pie__u_1": {"score": 4, "reason": "listening quietly", "hook": ""},
            },
            "cut_in_hook": "",
            "failed_ids": [],
            "succeeded_count": 2,
        }

    async def noop(*args, **kwargs):
        return None

    monkeypatch.setattr(service, "handle_chat_request", fake_calm_child)
    monkeypatch.setattr(temp_group_continue, "run_temp_group_bubble_score_check", calm_scores)

    req = ChatRequest(
        username="alice",
        character_id="pinkie_pie__u_1",
        conversation_id="conv_1",
        mode="normal",
        messages=[ChatMessage(role="user", content="@玉琪派 慢慢说，我们都听着。", message_id="u_calm")],
    )
    req._temp_group_active_for_turn = True
    resp = asyncio.run(
        service._handle_normal_multi_speaker_request(
            request=req,
            reply_character_ids=["marble_pie__u_1"],
            x_client_id="android",
            x_chat_auth="tok",
            active_model={},
            use_json_protocol=True,
            release_lock=noop,
        )
    )
    events = json.loads(resp.body)["events"]
    delivered = [e["id"] for e in events if e.get("type") == "assistant_paragraph"]
    assert delivered == ["m_b1", "m_b2", "m_b3", "m_b4"]

    with sqlite3.connect(db_path) as conn:
        stored = [
            r[0]
            for r in conn.execute(
                "SELECT message_id FROM messages WHERE conversation_id='conv_1' AND speaker_character_id='marble_pie__u_1' AND message_id LIKE 'm_b%' ORDER BY sequence_number ASC"
            ).fetchall()
        ]
    assert stored == ["m_b1", "m_b2", "m_b3", "m_b4"]
    sess = get_temp_group_session(db_path, "alice", "pinkie_pie__u_1", "conv_1")
    assert sess["pending_interrupter"] is None


def test_user_new_message_clears_stale_pending_interrupter_and_multi_at_opens_single_speaker(tmp_path, monkeypatch):
    db_path = _init_temp_db(tmp_path)
    with sqlite3.connect(db_path) as conn:
        conn.execute("INSERT INTO characters (id, user_id, name, avatar) VALUES ('rainbow_dash__u_1', 1, '云宝', 'rd.png')")
        conn.execute("INSERT INTO characters (id, user_id, name, avatar) VALUES ('rarity__u_1', 1, '珍奇', 'r.png')")

    from Backend.chat_modules import normal_speaker
    from Backend.chat_modules.service_impl import chat_request_helpers

    monkeypatch.setattr(temp_group_session, "resolve_db_path", lambda p=None: str(p or db_path))
    monkeypatch.setattr(temp_group_continue, "resolve_db_path", lambda p=None: str(p or db_path))

    char_names = {
        "pinkie_pie__u_1": "碧琪",
        "rainbow_dash__u_1": "云宝",
        "rarity__u_1": "珍奇",
    }

    async def fake_load_char(username, cid):
        return {"id": cid, "name": char_names.get(cid, cid)}

    monkeypatch.setattr(normal_speaker, "load_owned_visible_character", fake_load_char)

    # Seed a stale pending_interrupter before user sends a new multi-@ message.
    activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        primary_name="碧琪",
        guest_participants=[{"character_id": "rainbow_dash__u_1", "name": "云宝", "is_primary": False}],
    )
    temp_group_session.set_pending_interrupter(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        {"speaker_id": "rainbow_dash__u_1", "interrupted_speaker_id": "pinkie_pie__u_1", "cut_in_hook": "stale"},
    )
    assert get_temp_group_session(db_path, "alice", "pinkie_pie__u_1", "conv_1")["pending_interrupter"] is not None

    captured_multi = {}

    async def fake_multi_handler(**kwargs):
        captured_multi.update(kwargs)
        return JSONResponse({"events": [{"type": "done"}]})

    async def noop(*args, **kwargs):
        return []

    req = ChatRequest(
        username="alice",
        character_id="pinkie_pie__u_1",
        conversation_id="conv_1",
        mode="normal",
        messages=[ChatMessage(role="user", content="@云宝 @珍奇 明天镇上的庆典你们商量一下吧", message_id="u_multi")],
    )
    req._normal_autonomous_harness_requested = True

    asyncio.run(
        chat_request_helpers.handle_requested_normal_reply_speakers_if_needed(
            req,
            "android",
            "tok",
            {},
            True,
            noop,
            "alice",
            "pinkie_pie__u_1",
            "android",
            SimpleNamespace(DB_PATH=str(db_path), model_manager=SimpleNamespace()),
            temp_group_continue.logger,
            lambda r: ["rainbow_dash__u_1", "rarity__u_1"],
            noop,
            noop,
            noop,
            lambda r, ids: ids,
            fake_multi_handler,
        )
    )

    # Multi-@ single-opener: ALL 3 registered in session, ONLY first speaker opens /api/chat, stale pending cleared!
    sess = get_temp_group_session(db_path, "alice", "pinkie_pie__u_1", "conv_1")
    assert [p["character_id"] for p in sess["participants"]] == [
        "pinkie_pie__u_1",
        "rainbow_dash__u_1",
        "rarity__u_1",
    ]
    assert sess["pending_interrupter"] is None
    assert captured_multi["reply_character_ids"] == ["rainbow_dash__u_1"]
    assert getattr(req, "_normal_multi_original_reply_character_ids", None) == ["rainbow_dash__u_1", "rarity__u_1"]


def test_parallel_per_character_persona_scoring_and_partial_failure_resilience(tmp_path, monkeypatch):
    db_path = _init_temp_db(tmp_path)
    temp_group_arbiter.clear_persona_excerpt_cache()
    with sqlite3.connect(db_path) as conn:
        conn.execute(
            "UPDATE characters SET data=?, prompt=? WHERE id='pinkie_pie__u_1'",
            (json.dumps({"profilePersonality": "超级爱办派对、乐观跳脱"}), "我是碧琪，最爱惊喜派对和蛋糕！"),
        )
        conn.execute(
            "INSERT INTO characters (id, user_id, name, avatar, data, prompt) VALUES ('rainbow_dash__u_1', 1, '云宝', 'rd.png', ?, ?)",
            (json.dumps({"profilePersonality": "急性子、好胜、热爱极速飞行"}), "我是云宝，永远追求20%更酷！"),
        )
        conn.execute(
            "INSERT INTO characters (id, user_id, name, avatar, data, prompt) VALUES ('rarity__u_1', 1, '珍奇', 'r.png', ?, ?)",
            (json.dumps({"profilePersonality": "追求完美时尚、绝不容忍粗俗"}), "我是珍奇，高雅品味高于一切。"),
        )

    participants = [
        {"character_id": "pinkie_pie__u_1", "name": "碧琪", "is_primary": True},
        {"character_id": "rainbow_dash__u_1", "name": "云宝", "is_primary": False},
        {"character_id": "rarity__u_1", "name": "珍奇", "is_primary": False},
    ]

    inflight = 0
    max_concurrency = 0
    seen_system_by_target: dict[str, str] = {}

    async def fake_complete(payload, timeout_seconds):
        nonlocal inflight, max_concurrency
        inflight += 1
        max_concurrency = max(max_concurrency, inflight)
        await asyncio.sleep(0.03)
        try:
            user_data = json.loads(payload["messages"][1]["content"])
            sys_text = payload["messages"][0]["content"]
            target_id = user_data.get("target_character_id")
            if target_id:
                seen_system_by_target[target_id] = sys_text
                if target_id == "pinkie_pie__u_1":
                    # Simulate 1 character failing — group MUST NOT crash and defaults to 0!
                    raise RuntimeError("simulated local slot hiccup")
                if target_id == "rarity__u_1":
                    return {"choices": [{"message": {"content": json.dumps({"score": 9, "reason": "disagrees", "hook": "茶会绝不无聊"})}}]}
                return {"choices": [{"message": {"content": json.dumps({"score": 6, "reason": "mid point", "hook": ""})}}]}
            # Group-state call in run_temp_group_arbiter
            return {
                "choices": [{
                    "message": {
                        "content": json.dumps({
                            "scene_changed": False,
                            "dissolve": False,
                            "dissolve_reason": "",
                            "leaving_character_ids": [],
                            "not_following_character_ids": [],
                            "pause_for_user": False,
                        })
                    }
                }]
            }
        finally:
            inflight -= 1

    monkeypatch.setattr(temp_group_arbiter, "_complete_arbiter", fake_complete)

    # 1. Per-bubble parallel scoring (3 concurrent persona calls, 1 fails gracefully)
    res_bubble = asyncio.run(
        temp_group_arbiter.run_temp_group_bubble_score_check(
            recent_messages=[{"role": "user", "content": "明天庆典怎么办？"}],
            current_scene={"location": "方糖屋"},
            participants=participants,
            current_speaker_id="rainbow_dash__u_1",
            current_speaker_name="云宝",
            delivered_bubbles=["什么优雅茶会，太无聊了！"],
            remaining_bubble_count=2,
            main_character_id="pinkie_pie__u_1",
            main_name="碧琪",
            username="alice",
            db_path=db_path,
        )
    )
    assert max_concurrency >= 2
    assert "超级爱办派对" in seen_system_by_target["pinkie_pie__u_1"]
    assert "热爱极速飞行" in seen_system_by_target["rainbow_dash__u_1"]
    assert "追求完美时尚" in seen_system_by_target["rarity__u_1"]
    assert res_bubble["scores"]["pinkie_pie__u_1"]["score"] == 0
    assert res_bubble["scores"]["rainbow_dash__u_1"]["score"] == 6
    assert res_bubble["scores"]["rarity__u_1"]["score"] == 9
    assert res_bubble["failed_ids"] == ["pinkie_pie__u_1"]

    eval_bubble = temp_group_arbiter.evaluate_bubble_score_decision(
        res_bubble,
        participants=participants,
        current_speaker_id="rainbow_dash__u_1",
    )
    assert eval_bubble["should_interrupt"] is True
    assert eval_bubble["interrupter_id"] == "rarity__u_1"
    assert eval_bubble["cut_in_hook"] == "茶会绝不无聊"

    # 2. Between-turns arbiter runs 1 state + K persona calls concurrently
    max_concurrency = 0
    res_turn = asyncio.run(
        run_temp_group_arbiter(
            recent_messages=[{"role": "user", "content": "继续聊吧"}],
            current_scene={"location": "方糖屋"},
            participants=participants,
            latest_event="character_turn",
            last_speaker_id="rainbow_dash__u_1",
            main_character_id="pinkie_pie__u_1",
            main_name="碧琪",
            username="alice",
            db_path=db_path,
        )
    )
    assert max_concurrency >= 3
    assert res_turn["scores"]["pinkie_pie__u_1"]["score"] == 0
    assert res_turn["scores"]["rarity__u_1"]["score"] == 9
    assert res_turn["scores"]["rainbow_dash__u_1"]["score"] == 6


def test_pure_action_bubble_skips_mid_turn_cut_in_until_spoken_bubble(tmp_path, monkeypatch):
    db_path = _init_temp_db(tmp_path)
    monkeypatch.setattr(temp_group_session, "resolve_db_path", lambda p=None: str(p or db_path))
    monkeypatch.setattr(temp_group_continue, "resolve_db_path", lambda p=None: str(p or db_path))

    activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        primary_name="碧琪",
        guest_participants=[{"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False}],
    )

    bubbles = [
        ("act_1", "（我从半空中俯冲下来，稳稳落在圆桌旁）"),
        ("act_2", "(adjusts wings quietly)"),
        ("spk_1", "我觉得明天应该先搭个超酷的彩虹拱门，再把甜点车推到广场中央！"),
        ("spk_2", "这是第四条未送达气泡，应该在第三条被自然插话后截断。"),
    ]

    async def fake_child(child_req, *args, **kwargs):
        with sqlite3.connect(db_path) as conn:
            for idx, (mid, content) in enumerate(bubbles):
                conn.execute(
                    "INSERT INTO messages (id, message_id, conversation_id, role, content, timestamp, sequence_number, speaker_character_id, speaker_name) "
                    "VALUES (?, ?, 'conv_1', 'assistant', ?, ?, ?, 'pinkie_pie__u_1', '碧琪')",
                    (mid, mid, content, 4000 + idx, 30 + idx),
                )
        events = [
            {
                "type": "assistant_paragraph",
                "id": mid,
                "content": content,
                "index": idx,
                "total": len(bubbles),
                "speaker_character_id": "pinkie_pie__u_1",
                "speaker_name": "碧琪",
            }
            for idx, (mid, content) in enumerate(bubbles)
        ]
        events.append({"type": "save_status", "success": True, "assistant_message_ids": [m for m, _ in bubbles]})
        events.append({"type": "done"})
        return JSONResponse({"events": events})

    scorer_invocations = []

    async def spy_bubble_score(**kwargs):
        scorer_invocations.append(list(kwargs["delivered_bubbles"]))
        return {
            "scores": {
                "pinkie_pie__u_1": {"score": 6, "reason": "shared concrete idea", "hook": ""},
                "marble_pie__u_1": {"score": 9, "reason": "wants to chime in on arch", "hook": "彩虹拱门和甜点车"},
            },
            "cut_in_hook": "",
            "failed_ids": [],
            "succeeded_count": 2,
        }

    async def noop(*args, **kwargs):
        return None

    monkeypatch.setattr(service, "handle_chat_request", fake_child)
    monkeypatch.setattr(temp_group_continue, "run_temp_group_bubble_score_check", spy_bubble_score)

    req = ChatRequest(
        username="alice",
        character_id="pinkie_pie__u_1",
        conversation_id="conv_1",
        mode="normal",
        messages=[ChatMessage(role="user", content="@玉琪派 你们商量一下庆典吧", message_id="u_act")],
    )
    req._temp_group_active_for_turn = True
    resp = asyncio.run(
        service._handle_normal_multi_speaker_request(
            request=req,
            reply_character_ids=["pinkie_pie__u_1"],
            x_client_id="android",
            x_chat_auth="tok",
            active_model={},
            use_json_protocol=True,
            release_lock=noop,
        )
    )
    events = json.loads(resp.body)["events"]
    delivered_ids = [e["id"] for e in events if e.get("type") == "assistant_paragraph"]

    # Pure-action bubbles act_1 & act_2 MUST skip scorer completely; scorer runs only after spk_1!
    assert len(scorer_invocations) == 1
    assert len(scorer_invocations[0]) == 3
    assert delivered_ids == ["act_1", "act_2", "spk_1"]

    with sqlite3.connect(db_path) as conn:
        stored_ids = [
            r[0]
            for r in conn.execute(
                "SELECT message_id FROM messages WHERE conversation_id='conv_1' AND message_id IN ('act_1','act_2','spk_1','spk_2') ORDER BY sequence_number ASC"
            ).fetchall()
        ]
    assert stored_ids == ["act_1", "act_2", "spk_1"]


def test_compact_persona_score_max_tokens_48_and_minimal_json_parsing():
    payload = temp_group_arbiter.build_persona_score_payload(
        participant={"character_id": "rarity", "name": "珍奇", "persona_excerpt": "追求高雅品味"},
        recent_messages=[{"role": "user", "content": "商量庆典吧"}],
        current_scene={},
        participants=[
            {"character_id": "rainbow_dash", "name": "云宝", "is_primary": False},
            {"character_id": "rarity", "name": "珍奇", "is_primary": False},
        ],
        phase="mid_turn",
        current_speaker_id="rainbow_dash",
        current_speaker_name="云宝",
        delivered_bubbles=["明天办热血飞行秀！"],
        remaining_bubble_count=2,
    )
    assert payload["max_tokens"] == 48
    user_obj = json.loads(payload["messages"][1]["content"])
    assert user_obj["latest_bubble"] == "明天办热血飞行秀！"
    assert user_obj["delivered_spoken_count"] == 1

    # Compact JSON without reason parses cleanly
    p1 = temp_group_arbiter.parse_persona_score_json('{"score": 8}')
    assert p1 == {"score": 8, "reason": "", "hook": "", "ok": True}
    p2 = temp_group_arbiter.parse_persona_score_json('{"score": 9, "hook": "热血飞行秀"}')
    assert p2 == {"score": 9, "reason": "", "hook": "热血飞行秀", "ok": True}


def test_mid_turn_pure_action_lead_in_bubble_skips_cut_in_check(monkeypatch):
    scorer_called = []

    async def spy_scorer(**kwargs):
        scorer_called.append(kwargs)
        return {
            "scores": {
                "pinkie_pie__u_1": {"score": 4, "reason": "", "hook": ""},
                "rainbow_dash__u_1": {"score": 9, "reason": "", "hook": "cut"},
            },
            "cut_in_hook": "",
            "failed_ids": [],
            "succeeded_count": 2,
        }

    monkeypatch.setattr(temp_group_continue, "run_temp_group_bubble_score_check", spy_scorer)
    session = {
        "participants": [
            {"character_id": "pinkie_pie__u_1", "name": "碧琪", "is_primary": True},
            {"character_id": "rainbow_dash__u_1", "name": "云宝", "is_primary": False},
        ],
        "silent_turns": {"pinkie_pie__u_1": 0, "rainbow_dash__u_1": 1},
    }

    # Latest bubble is pure action lead-in after an earlier spoken bubble -> MUST skip scorer!
    res_action_tail = asyncio.run(
        temp_group_continue.evaluate_mid_turn_cut_in_after_bubble(
            recent_messages=[],
            current_scene={},
            session=session,
            current_speaker_id="pinkie_pie__u_1",
            current_speaker_name="碧琪",
            delivered_bubbles=["别担心，我支持珍奇的计划！", "（我一边小跑着一边回头欢快地嚷着）"],
            remaining_bubble_count=1,
            main_character_id="pinkie_pie__u_1",
            main_name="碧琪",
        )
    )
    assert res_action_tail is None
    assert scorer_called == []

    # When latest bubble has enough spoken text (>= 9 chars) -> scorer runs normally!
    res_spoken_tail = asyncio.run(
        temp_group_continue.evaluate_mid_turn_cut_in_after_bubble(
            recent_messages=[],
            current_scene={},
            session=session,
            current_speaker_id="pinkie_pie__u_1",
            current_speaker_name="碧琪",
            delivered_bubbles=["别担心，我支持珍奇的计划！", "（我回头欢快地嚷着）我马上去楼下拿工具把彩带挂好！"],
            remaining_bubble_count=1,
            main_character_id="pinkie_pie__u_1",
            main_name="碧琪",
        )
    )
    assert res_spoken_tail is not None
    assert res_spoken_tail["speaker_id"] == "rainbow_dash__u_1"
    assert len(scorer_called) == 1

    # Ultra-short spoken bubble (<= 8 chars, e.g. shy "嗯哼……城堡。") -> skips cut-in check!
    res_ultra_short = asyncio.run(
        temp_group_continue.evaluate_mid_turn_cut_in_after_bubble(
            recent_messages=[],
            current_scene={},
            session=session,
            current_speaker_id="pinkie_pie__u_1",
            current_speaker_name="碧琪",
            delivered_bubbles=["嗯哼……城堡。"],
            remaining_bubble_count=1,
            main_character_id="pinkie_pie__u_1",
            main_name="碧琪",
        )
    )
    assert res_ultra_short is None
    assert len(scorer_called) == 1


def test_mid_turn_cut_in_decisive_margin_blocks_cozy_jitter_but_allows_quarrels():
    participants = [
        {"character_id": "pinkie", "name": "碧琪", "is_primary": True},
        {"character_id": "marble", "name": "玉琪派", "is_primary": False},
    ]

    # 8 vs 7 -> marginal cozy jitter MUST NOT interrupt
    res_8_7 = temp_group_arbiter.evaluate_bubble_score_decision(
        {"scores": {"pinkie": {"score": 7, "hook": ""}, "marble": {"score": 8, "hook": "紫色条纹"}}, "succeeded_count": 2},
        participants=participants,
        current_speaker_id="pinkie",
    )
    assert res_8_7["should_interrupt"] is False

    # 7 vs 6 -> below min score 8 MUST NOT interrupt
    res_7_6 = temp_group_arbiter.evaluate_bubble_score_decision(
        {"scores": {"pinkie": {"score": 6, "hook": ""}, "marble": {"score": 7, "hook": "附和"}}, "succeeded_count": 2},
        participants=participants,
        current_speaker_id="pinkie",
    )
    assert res_7_6["should_interrupt"] is False

    # 8 vs 6 -> decisive 2-point margin at score 8 MUST interrupt (strong debate spark)
    res_8_6 = temp_group_arbiter.evaluate_bubble_score_decision(
        {"scores": {"pinkie": {"score": 6, "hook": ""}, "marble": {"score": 8, "hook": "反方案"}}, "succeeded_count": 2},
        participants=participants,
        current_speaker_id="pinkie",
    )
    assert res_8_6["should_interrupt"] is True
    assert res_8_6["interrupter_id"] == "marble"

    # 9 vs 8 -> heated quarrel high score (>= 9 and > current) MUST interrupt
    res_9_8 = temp_group_arbiter.evaluate_bubble_score_decision(
        {"scores": {"pinkie": {"score": 8, "hook": ""}, "marble": {"score": 9, "hook": "直接冒犯"}}, "succeeded_count": 2},
        participants=participants,
        current_speaker_id="pinkie",
    )
    assert res_9_8["should_interrupt"] is True
    assert res_9_8["interrupter_id"] == "marble"


def test_agent_memory_review_defers_while_temp_group_active_and_handles_revision_conflict(tmp_path):
    from Backend.agent_memory import jobs as mem_jobs

    db_path = _init_temp_db(tmp_path)
    mem_jobs.initialize(str(db_path))
    with sqlite3.connect(db_path) as conn:
        conn.execute(
            "INSERT INTO messages (id, message_id, conversation_id, role, content, timestamp, sequence_number) "
            "VALUES ('m_tg_1', 'm_tg_1', 'conv_1', 'user', '早上好呀', 1000, 1)"
        )
        conn.execute(
            "UPDATE agent_memory_state SET due_at = 0 WHERE username = 'alice' AND character_id = 'pinkie_pie__u_1'"
        )
        conn.commit()

    activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_1",
        primary_name="碧琪",
        guest_participants=[{"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False}],
    )

    # While temp group is active, background archive review MUST NOT claim this character pair!
    assert mem_jobs.claim(str(db_path), relationship_only=False) is None

    # Once dissolved, background archive review CAN claim normally.
    dissolve_temp_group(db_path, "alice", "pinkie_pie__u_1", "conv_1")
    claimed = mem_jobs.claim(str(db_path), relationship_only=False)
    assert claimed is not None and claimed["character_id"] == "pinkie_pie__u_1"

    # Simulate concurrent message deletion/insertion (mid-turn cut-in) bumping revision while review ran.
    with sqlite3.connect(db_path) as conn:
        conn.execute("DELETE FROM messages WHERE message_id = 'm_tg_1'")
        conn.commit()
    mem_jobs.finish(
        str(db_path),
        claimed,
        error="MemoryConflictError: Memory scope changed or reset while task was running",
    )
    st = mem_jobs.status(str(db_path), "alice", "pinkie_pie__u_1")
    assert st["last_error"] is None
    assert st["attempts"] == 0
    assert st["running"] is False


def test_cancellation_after_first_visible_bubble_still_advances_speaker_turn(tmp_path, monkeypatch):
    """When Bubble #1 is already delivered and cancellation occurs on Bubble #2+,
    last_speaker_id and auto_continue_count MUST advance to prevent regenerating the same speaker in a loop."""
    db_path = _init_temp_db(tmp_path)
    fake_db = _FakeDB(db_path)

    activate_or_add_participants(
        db_path,
        "alice",
        "pinkie_pie__u_1",
        "conv_cancel_loop",
        primary_name="碧琪",
        guest_participants=[{"character_id": "marble_pie__u_1", "name": "玉琪派", "is_primary": False}],
    )
    # Initial state: marble_pie just spoke on the user turn; auto_continue_count = 0.
    record_speaker_turn(
        db_path, "alice", "pinkie_pie__u_1", "conv_cancel_loop",
        "marble_pie__u_1", increment_auto_continue=False,
    )

    from Backend.routes import auth as auth_route
    from Backend.db import conversations_dao
    from Backend import background_jobs, db as db_pkg, websocket as ws_mod
    from Backend.chat_modules import normal_delivery

    monkeypatch.setattr(db_pkg, "get_database", lambda: fake_db)
    monkeypatch.setattr(temp_group_session, "resolve_db_path", lambda p=None: str(p or db_path))
    monkeypatch.setattr(temp_group_continue, "resolve_db_path", lambda p=None: str(p or db_path))
    monkeypatch.setattr(background_jobs, "create_tracked_task", lambda coro, **kw: asyncio.create_task(coro))

    async def verify_token(token):
        return "alice"

    async def fake_load_convs(self, username, character_id):
        return [{
            "id": "conv_cancel_loop",
            "messages": [
                {"message_id": "u1", "role": "user", "content": "@玉琪派", "timestamp": 1},
                {
                    "message_id": "m1", "role": "assistant", "content": "我想抱紧你……",
                    "speaker_character_id": "marble_pie__u_1", "speaker_name": "玉琪派", "timestamp": 2,
                },
            ],
        }]

    class _FakeMembership:
        async def check_daily_quota(self, username):
            return {"allowed": True}

    async def noop(*args, **kwargs):
        return None

    async def fake_arbiter(**kwargs):
        return {
            "scene_changed": False,
            "dissolve": False,
            "scores": {"pinkie_pie__u_1": {"score": 9}, "marble_pie__u_1": {"score": 3}},
            "pause_for_user": False,
        }

    async def fake_handle_chat(req, client_id, auth, model, use_json_protocol=False):
        return JSONResponse({
            "events": [
                {"type": "assistant_paragraph", "id": "b1", "content": "（我把脸颊贴向你）抱紧一点也没关系！", "speaker_name": "碧琪"},
                {"type": "assistant_paragraph", "id": "b2", "content": "到了小马镇我帮你弄个安静角落！", "speaker_name": "碧琪"},
                {"type": "save_status", "success": True},
                {"type": "done"},
            ]
        })

    async def fake_cut_in(**kwargs):
        return None

    release_calls = {"n": 0}

    async def fake_release(self, event, req, delay_seconds=0.0):
        release_calls["n"] += 1
        if release_calls["n"] == 2:
            raise normal_delivery.DeliveryCancelled("superseded_by_new_user_message")

    monkeypatch.setattr(auth_route, "auth_token_verify", verify_token)
    monkeypatch.setattr(conversations_dao.ConversationsDAO, "load_conversations", fake_load_convs)
    monkeypatch.setattr(db_pkg, "get_membership_dao", lambda: _FakeMembership())
    monkeypatch.setattr(ws_mod.manager, "broadcast_to_user", noop)
    monkeypatch.setattr(temp_group_continue, "run_temp_group_arbiter", fake_arbiter)
    monkeypatch.setattr(temp_group_continue, "evaluate_mid_turn_cut_in_after_bubble", fake_cut_in)
    monkeypatch.setattr(service, "handle_chat_request", fake_handle_chat)
    monkeypatch.setattr(service, "_normal_message_event_delay_seconds", lambda ev: 0.0)
    monkeypatch.setattr(normal_delivery.NormalDeliverySession, "release", fake_release)

    async def scenario():
        gc_body = GroupContinueRequest(
            character_id="pinkie_pie__u_1",
            conversation_id="conv_cancel_loop",
            client_id="android",
            last_message_id="m1",
            mode="normal",
        )
        gc_resp = await handle_temp_group_continue_request(
            gc_body, "android", "tok", {"model_name": "synthetic"}, use_json_protocol=False
        )
        events = []
        async for chunk in gc_resp.body_iterator:
            text = chunk.decode() if isinstance(chunk, bytes) else str(chunk)
            events.extend(_parse_sse_events(text))

        delivered = [e for e in events if e.get("type") == "assistant_paragraph"]
        assert len(delivered) == 1
        assert delivered[0]["id"] == "b1"
        assert any(e.get("type") == "cancelled" for e in events)

        sess = get_temp_group_session(db_path, "alice", "pinkie_pie__u_1", "conv_cancel_loop")
        assert sess is not None
        assert sess["last_speaker_id"] == "pinkie_pie__u_1"
        assert sess["auto_continue_count"] == 1
        assert sess["pending_interrupter"] is None

    asyncio.run(scenario())


# ==================== 11. Static Chinese Prose Policy Zero Violations ====================

def test_temp_group_runtime_modules_have_zero_static_chinese_prose_violations():
    from test_emotion_continuity_and_profile_split import _find_static_chinese_prose_violations

    for rel in (
        "chat_modules/temp_group_session.py",
        "chat_modules/temp_group_arbiter.py",
        "chat_modules/temp_group_continue.py",
        "chat_modules/autonomous_followup.py",
    ):
        assert _find_static_chinese_prose_violations(ROOT / rel) == [], rel
