# -*- coding: utf-8 -*-
from __future__ import annotations

import asyncio
import json

import aiosqlite
import pytest
from fastapi import HTTPException

from Backend.character_limits import (
    CERTIFIED_CHARACTER_PROMPT_MAX_CHARS,
    USER_CHARACTER_PROMPT_MAX_CHARS,
    character_prompt_limit,
    is_certified_character,
    validate_character_prompt_length,
)
from Backend.db.characters_dao import CharactersDAO
from Backend.db.database import Database
from Backend.db.users_dao import UsersDAO
from Backend.routes import character_hall as character_hall_routes
from Backend.routes import characters as characters_routes
from Backend.routes.admin import characters as admin_characters_routes


def test_helper_limits_and_anti_spoofing():
    assert CERTIFIED_CHARACTER_PROMPT_MAX_CHARS == 3000
    assert USER_CHARACTER_PROMPT_MAX_CHARS == 2000

    assert is_certified_character({"owner": "System"}) is True
    assert is_certified_character({"isOfficialSource": True}) is True
    assert is_certified_character({"isOfficialReference": True}) is True
    assert is_certified_character({"officialSourceId": "twilight_sparkle"}) is True
    assert is_certified_character({"owner": "alice", "name": "OC"}) is False

    # Server-side owner context ignores client-spoofed flags.
    spoofed = {
        "name": "伪装官方",
        "owner": "System",
        "owner_raw": "System",
        "publicOwner": "System",
        "isCertified": True,
        "isOfficialSource": True,
        "isOfficialReference": True,
        "officialSourceId": "twilight_sparkle",
        "prompt": "x" * 2001,
    }
    assert is_certified_character(
        spoofed,
        owner_username="alice",
        is_official_source=False,
        is_official_reference=False,
        official_source_id="",
    ) is False
    assert character_prompt_limit(
        spoofed,
        owner_username="alice",
        is_official_source=False,
        is_official_reference=False,
        official_source_id="",
    ) == 2000
    with pytest.raises(HTTPException) as exc_info:
        validate_character_prompt_length(
            spoofed,
            owner_username="alice",
            is_official_source=False,
            is_official_reference=False,
            official_source_id="",
        )
    assert exc_info.value.status_code == 400
    assert "伪装官方" in exc_info.value.detail
    assert "2001" in exc_info.value.detail
    assert "2000" in exc_info.value.detail


def _patch_save_characters_deps(monkeypatch, db: Database):
    monkeypatch.setattr(characters_routes, "get_database", lambda: db)

    async def _noop_broadcast(*args, **kwargs):
        return None

    async def _passthrough_voice(db_obj, *, username: str, char: dict, connection=None):
        return char

    async def _fake_auth_verify(token: str) -> str:
        if token == "system-token":
            return "System"
        raise HTTPException(status_code=401, detail="invalid token")

    monkeypatch.setattr(characters_routes.manager, "broadcast_sync", _noop_broadcast)
    monkeypatch.setattr(characters_routes, "ensure_character_voice_registered", _passthrough_voice)
    if hasattr(characters_routes, "auth_token_verify"):
        monkeypatch.setattr(characters_routes, "auth_token_verify", _fake_auth_verify)
    monkeypatch.setattr(characters_routes, "COMPANION_SLIM_PROMPT_ENABLED", False)


async def _call_save_characters(payload: dict, *, x_chat_auth: str | None = None):
    import inspect
    kwargs = {}
    if x_chat_auth is not None and "x_chat_auth" in inspect.signature(characters_routes.save_characters).parameters:
        kwargs["x_chat_auth"] = x_chat_auth
    return await characters_routes.save_characters(payload, **kwargs)


async def _seed_user(db: Database, username: str) -> None:
    users = UsersDAO(db)
    await users.create_user(username, "pw")


async def _insert_raw_character(
    db: Database,
    *,
    username: str,
    char_id: str,
    name: str,
    prompt: str,
    is_official_source: int = 0,
    is_official_reference: int = 0,
    official_source_id: str | None = None,
) -> None:
    async with aiosqlite.connect(db.db_path) as conn:
        user_id = await db._get_user_id(conn, username)
        data = {
            "id": char_id,
            "name": name,
            "owner": username,
            "owner_raw": username,
            "canEdit": not bool(is_official_reference),
            "isOfficialSource": bool(is_official_source),
            "isOfficialReference": bool(is_official_reference),
        }
        if official_source_id:
            data["officialSourceId"] = official_source_id
        await conn.execute(
            """INSERT INTO characters
               (id, user_id, name, avatar, prompt, bio, data, sort_order,
                official_source_id, is_official_reference, is_official_source, is_hidden)
               VALUES (?, ?, ?, '', ?, '', ?, 0, ?, ?, ?, 0)""",
            (
                char_id,
                user_id,
                name,
                prompt,
                json.dumps(data, ensure_ascii=False),
                official_source_id,
                is_official_reference,
                is_official_source,
            ),
        )
        await conn.commit()


def test_save_characters_user_and_certified_limits(tmp_path, monkeypatch):
    asyncio.run(_run_save_characters_user_and_certified_limits(tmp_path, monkeypatch))


async def _run_save_characters_user_and_certified_limits(tmp_path, monkeypatch):
    db = Database(str(tmp_path / "ponychat.db"))
    await db.init()
    await _seed_user(db, "alice")
    await _seed_user(db, "System")
    _patch_save_characters_deps(monkeypatch, db)

    # 1. Regular user: 2000 passes
    res = await characters_routes.save_characters(
        {
            "_integrity": "ok",
            "username": "alice",
            "save_intent": "auto_sync",
            "characters": [{"id": "u1", "name": "自建角色", "prompt": "字" * 2000}],
        }
    )
    assert res["success"] is True

    # 2. Regular user: 2001 rejected with 400
    with pytest.raises(HTTPException) as exc_info:
        await characters_routes.save_characters(
            {
                "_integrity": "ok",
                "username": "alice",
                "save_intent": "auto_sync",
                "characters": [{"id": "u2", "name": "超长自建", "prompt": "字" * 2001}],
            }
        )
    assert exc_info.value.status_code == 400
    assert "超长自建" in exc_info.value.detail
    assert "2001" in exc_info.value.detail
    assert "2000" in exc_info.value.detail

    # 3. Regular user spoofing official flags still rejected at 2001
    with pytest.raises(HTTPException) as exc_info:
        await characters_routes.save_characters(
            {
                "_integrity": "ok",
                "username": "alice",
                "save_intent": "auto_sync",
                "characters": [
                    {
                        "id": "u3",
                        "name": "伪装认证",
                        "owner": "System",
                        "isOfficialSource": True,
                        "isCertified": True,
                        "prompt": "字" * 2001,
                    }
                ],
            }
        )
    assert exc_info.value.status_code == 400
    assert "2000" in exc_info.value.detail

    # 4. Certified (System) character: 3000 passes
    res_sys = await _call_save_characters(
        {
            "_integrity": "ok",
            "username": "System",
            "save_intent": "auto_sync",
            "characters": [{"id": "twilight_sparkle", "name": "紫悦", "prompt": "紫" * 3000}],
        },
        x_chat_auth="system-token",
    )
    assert res_sys["success"] is True

    # 5. Certified (System) character: 3001 rejected with 400
    with pytest.raises(HTTPException) as exc_info:
        await _call_save_characters(
            {
                "_integrity": "ok",
                "username": "System",
                "save_intent": "auto_sync",
                "characters": [{"id": "twilight_sparkle", "name": "紫悦", "prompt": "紫" * 3001}],
            },
            x_chat_auth="system-token",
        )
    assert exc_info.value.status_code == 400
    assert "紫悦" in exc_info.value.detail
    assert "3001" in exc_info.value.detail
    assert "3000" in exc_info.value.detail


def test_save_characters_legacy_and_official_reference_edge_cases(tmp_path, monkeypatch):
    asyncio.run(_run_save_characters_legacy_and_official_reference_edge_cases(tmp_path, monkeypatch))


async def _run_save_characters_legacy_and_official_reference_edge_cases(tmp_path, monkeypatch):
    db = Database(str(tmp_path / "ponychat.db"))
    await db.init()
    await _seed_user(db, "alice")
    await _seed_user(db, "System")
    _patch_save_characters_deps(monkeypatch, db)

    legacy_prompt = "旧" * 2500
    await _insert_raw_character(db, username="alice", char_id="legacy-1", name="存量角色", prompt=legacy_prompt)
    await _insert_raw_character(db, username="alice", char_id="other-1", name="待删角色", prompt="短设定")
    await _insert_raw_character(
        db,
        username="System",
        char_id="twilight_sparkle",
        name="紫悦",
        prompt="官" * 2800,
        is_official_source=1,
    )
    await _insert_raw_character(
        db,
        username="alice",
        char_id="twilight_sparkle__u_1",
        name="紫悦",
        prompt="",
        is_official_reference=1,
        official_source_id="twilight_sparkle",
    )

    # A. Batch auto_sync with untouched legacy char + official ref (carrying 2800 source prompt) + new valid char PASSES
    res = await characters_routes.save_characters(
        {
            "_integrity": "ok",
            "username": "alice",
            "save_intent": "auto_sync",
            "characters": [
                {"id": "legacy-1", "name": "存量角色", "prompt": legacy_prompt},
                {"id": "other-1", "name": "待删角色", "prompt": "短设定"},
                {
                    "id": "twilight_sparkle__u_1",
                    "name": "紫悦",
                    "prompt": "官" * 2800,
                    "isOfficialReference": True,
                    "officialSourceId": "twilight_sparkle",
                },
                {"id": "new-ok", "name": "新角色", "prompt": "新" * 500},
            ],
        }
    )
    assert res["success"] is True

    # B. Editing the legacy character's prompt to another over-limit value (2100) is REJECTED
    with pytest.raises(HTTPException) as exc_info:
        await characters_routes.save_characters(
            {
                "_integrity": "ok",
                "username": "alice",
                "save_intent": "auto_sync",
                "characters": [
                    {"id": "legacy-1", "name": "存量角色", "prompt": "改" * 2100},
                    {"id": "new-ok", "name": "新角色", "prompt": "新" * 500},
                ],
            }
        )
    assert exc_info.value.status_code == 400
    assert "存量角色" in exc_info.value.detail
    assert "2100" in exc_info.value.detail

    # C. Single-character explicit user_edit targeting the over-limit legacy character is REJECTED
    with pytest.raises(HTTPException) as exc_info:
        await characters_routes.save_characters(
            {
                "_integrity": "ok",
                "username": "alice",
                "save_intent": "user_edit",
                "characters": [{"id": "legacy-1", "name": "存量角色", "prompt": legacy_prompt}],
            }
        )
    assert exc_info.value.status_code == 400
    assert "存量角色" in exc_info.value.detail

    # D. Explicit delete of another character while keeping untouched legacy char PASSES
    res_del = await characters_routes.save_characters(
        {
            "_integrity": "ok",
            "username": "alice",
            "save_intent": "user_edit",
            "deleted_characters": ["other-1"],
            "characters": [{"id": "legacy-1", "name": "存量角色", "prompt": legacy_prompt}],
        }
    )
    assert res_del["success"] is True

    # E. Trimming legacy character down to 2000 PASSES even under single-character user_edit
    res_trim = await characters_routes.save_characters(
        {
            "_integrity": "ok",
            "username": "alice",
            "save_intent": "user_edit",
            "characters": [{"id": "legacy-1", "name": "存量角色", "prompt": "精" * 2000}],
        }
    )
    assert res_trim["success"] is True


def test_character_hall_publish_and_edit_prompt_limits(tmp_path, monkeypatch):
    asyncio.run(_run_character_hall_publish_and_edit_prompt_limits(tmp_path, monkeypatch))


async def _run_character_hall_publish_and_edit_prompt_limits(tmp_path, monkeypatch):
    db = Database(str(tmp_path / "ponychat.db"))
    await db.init()
    await _seed_user(db, "alice")
    await _seed_user(db, "System")

    monkeypatch.setattr(character_hall_routes, "get_database", lambda: db)
    monkeypatch.setattr(character_hall_routes, "get_users_dao", lambda: UsersDAO(db))

    # Seed legacy over-limit user char, valid user char, valid System char, over-limit System char
    await _insert_raw_character(db, username="alice", char_id="u-over", name="超长发布", prompt="超" * 2001)
    await _insert_raw_character(db, username="alice", char_id="u-ok", name="正常发布", prompt="正" * 2000)
    await _insert_raw_character(
        db, username="System", char_id="sys-ok", name="官方正常", prompt="官" * 3000, is_official_source=1
    )
    await _insert_raw_character(
        db, username="System", char_id="sys-over", name="官方超长", prompt="官" * 3001, is_official_source=1
    )

    with pytest.raises(HTTPException) as exc_info:
        await character_hall_routes.publish_character("u-over", username="alice", x_username="alice")
    assert exc_info.value.status_code == 400
    assert "2000" in exc_info.value.detail

    pub_user = await character_hall_routes.publish_character("u-ok", username="alice", x_username="alice")
    user_hall_id = pub_user["hallId"]

    pub_sys = await character_hall_routes.publish_character("sys-ok", username="System", x_username="System")
    sys_hall_id = pub_sys["hallId"]

    with pytest.raises(HTTPException) as exc_info:
        await character_hall_routes.publish_character("sys-over", username="System", x_username="System")
    assert exc_info.value.status_code == 400
    assert "3000" in exc_info.value.detail

    # Edit hall entries: 2001 rejected for user, 3000 ok for System, 3001 rejected for System
    with pytest.raises(HTTPException) as exc_info:
        await character_hall_routes.edit_hall_character(
            user_hall_id,
            username="alice",
            x_username="alice",
            body={"character": {"name": "正常发布", "prompt": "改" * 2001}},
        )
    assert exc_info.value.status_code == 400
    assert "2000" in exc_info.value.detail

    res_sys_edit = await character_hall_routes.edit_hall_character(
        sys_hall_id,
        username="System",
        x_username="System",
        body={"character": {"name": "官方正常", "prompt": "改" * 3000}},
    )
    assert res_sys_edit["message"] == "大厅角色已更新"

    with pytest.raises(HTTPException) as exc_info:
        await character_hall_routes.edit_hall_character(
            sys_hall_id,
            username="System",
            x_username="System",
            body={"character": {"name": "官方正常", "prompt": "改" * 3001}},
        )
    assert exc_info.value.status_code == 400
    assert "3000" in exc_info.value.detail


def test_admin_create_and_edit_character_prompt_limits(tmp_path, monkeypatch):
    asyncio.run(_run_admin_create_and_edit_character_prompt_limits(tmp_path, monkeypatch))


async def _run_admin_create_and_edit_character_prompt_limits(tmp_path, monkeypatch):
    db = Database(str(tmp_path / "ponychat.db"))
    await db.init()
    await _seed_user(db, "alice")
    await _seed_user(db, "System")

    async def _passthrough_voice(db_obj, *, username: str, char: dict, connection=None):
        return char

    monkeypatch.setattr(admin_characters_routes, "get_database", lambda: db)
    monkeypatch.setattr(admin_characters_routes, "ensure_character_voice_registered", _passthrough_voice)

    # Admin create (always System/certified): 3000 ok, 3001 rejected
    created = await admin_characters_routes.create_character(
        {"id": "sys_new", "name": "后台官方", "persona": "官" * 3000}
    )
    assert created["success"] is True

    with pytest.raises(HTTPException) as exc_info:
        await admin_characters_routes.create_character(
            {"id": "sys_too_long", "name": "后台超长", "persona": "官" * 3001}
        )
    assert exc_info.value.status_code == 400
    assert "3000" in exc_info.value.detail

    # Admin edit official character: 3000 ok, 3001 rejected
    edited_sys = await admin_characters_routes.edit_character(
        {"character_id": "sys_new", "persona": "新" * 3000}
    )
    assert edited_sys["success"] is True

    with pytest.raises(HTTPException) as exc_info:
        await admin_characters_routes.edit_character(
            {"character_id": "sys_new", "persona": "新" * 3001}
        )
    assert exc_info.value.status_code == 400
    assert "3000" in exc_info.value.detail

    # Admin edit user-owned legacy character: 2001 rejected, 2000 ok, visibility toggle without persona ok
    await _insert_raw_character(db, username="alice", char_id="alice_legacy", name="用户旧角色", prompt="旧" * 2400)

    toggle_ok = await admin_characters_routes.edit_character(
        {"character_id": "alice_legacy", "isWebVisible": False}
    )
    assert toggle_ok["success"] is True

    with pytest.raises(HTTPException) as exc_info:
        await admin_characters_routes.edit_character(
            {"character_id": "alice_legacy", "persona": "改" * 2001}
        )
    assert exc_info.value.status_code == 400
    assert "2000" in exc_info.value.detail

    edit_user_ok = await admin_characters_routes.edit_character(
        {"character_id": "alice_legacy", "persona": "改" * 2000}
    )
    assert edit_user_ok["success"] is True
