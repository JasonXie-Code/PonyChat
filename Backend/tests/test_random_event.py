import json
import sqlite3
from types import SimpleNamespace

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import ValidationError

from Backend import config, db
from Backend.agent_memory import jobs
from Backend.agent_memory.store import AgentMemoryStore
from Backend.chat_modules import autonomous_history, autonomous_scene_state, random_event
from Backend.chat_modules.system_instructions import current_system_instruction
from Backend.db.conversations_dao import ConversationsDAO
from Backend.routes import auth, chat
from Backend.utils import ChatRequest


@pytest.mark.asyncio
async def test_random_event_uses_deepseek_score_and_dialogue(monkeypatch):
    calls = []
    monkeypatch.setattr(random_event.model_manager, "get_models", lambda: [
        {"id": "other"},
        {"id": "deepseek-flash", "model_name": "deepseek-flash", "api_key": "test-key"},
    ])

    async def model(messages, config, **kwargs):
        calls.append((messages, config, kwargs))
        return SimpleNamespace(text='{"content":"（门廊外的风渐渐停了。）"}')

    monkeypatch.setattr(random_event, "call_llm", model)
    request = random_event.RandomEventRequest(score=4, character_name="玉琪派", messages=[
        {"role": "user", "content": "我们在门廊再坐一会儿。"},
    ])
    result = await random_event.generate_random_event(request, "test-user")

    assert result == "门廊外的风渐渐停了。"
    messages, config, kwargs = calls[0]
    assert config["id"] == "deepseek-flash"
    assert kwargs["json_mode"]
    assert kwargs["usage_meter_username"] == "test-user"
    assert "角色身体状态" in messages[0]["content"]
    assert "天气和环境" in messages[0]["content"]
    assert "3点是轻微不便，4点是小好事" in messages[0]["content"]
    assert json.loads(messages[1]["content"]) == {
        "score": 4,
        "character_name": "玉琪派",
        "messages": [{"role": "user", "content": "我们在门廊再坐一会儿。"}],
    }


@pytest.mark.asyncio
@pytest.mark.parametrize(("score", "candidate", "alternate", "expected"), [
    (1, "我正想站起来，后腿突然一软。", "玉琪派的后腿一时有些发软。", "玉琪派的后腿一时有些发软。"),
    (2, "你被风吹得站不稳。", "窗外的竹帘被风掀起。", "窗外的竹帘被风掀起。"),
    (3, "玉琪派脚下一滑，两人险些跌倒。", "玉琪派的蹄子在湿地板上打了个滑。", "玉琪派的蹄子在湿地板上打了个滑。"),
    (4, "窗边的灯亮了，Jason决定再等一会儿。", "窗边的灯亮了。", "窗边的灯亮了。"),
    (5, "You agree to stay a little longer.", "The rain lets up.", "The rain lets up."),
    (6, "门外的灯忽然亮了。", None, "门外的灯忽然亮了。"),
    (2, "The record player falls silent.", None, "The record player falls silent."),
    (6, "你开心地答应下来。", "我们决定现在出发。", None),
])
async def test_dice_rejects_candidates_that_take_control_of_the_user(monkeypatch, score, candidate, alternate, expected):
    monkeypatch.setattr(random_event.model_manager, "get_models", lambda: [
        {"id": "deepseek-flash", "model_name": "deepseek-flash", "api_key": "test-key"},
    ])

    async def model(messages, config, **kwargs):
        assert "骰点只决定角色自身或环境的变化" in messages[0]["content"]
        assert "用第三人称写旁白" in messages[0]["content"]
        assert json.loads(messages[1]["content"])["score"] == score
        return SimpleNamespace(text=json.dumps({"content": candidate, "alternate_content": alternate}))

    monkeypatch.setattr(random_event, "call_llm", model)
    request = random_event.RandomEventRequest(score=score, character_name="玉琪派", messages=[
        {"role": "assistant", "content": "还要继续等一会儿吗？"},
    ])

    if expected is None:
        with pytest.raises(ValueError, match="only describe the character or the environment"):
            await random_event.generate_random_event(request, "jason")
    else:
        assert await random_event.generate_random_event(request, "jason") == expected


@pytest.mark.asyncio
@pytest.mark.parametrize(("dialogue", "evidence", "shows_rainbow"), [
    (["窗外的雨势小了，水珠在微弱的光线下闪烁。"], None, False),
    (["阳光透过云缝直照农场。", "入夜后我们回到屋里，听见雨势渐小。"], "阳光透过云缝", False),
    (["外面已经是深夜，窗玻璃上有一点像阳光的灯影。"], "阳光", False),
    (["雨下得小了。"], "阳光透过云缝", False),
    (["夜里下了很久的雨。", "现在阳光透过云缝直照农场，雨势渐小。"], "阳光透过云缝", True),
])
async def test_rainbow_event_requires_current_sunlight(monkeypatch, dialogue, evidence, shows_rainbow):
    rainbow = "一道淡淡的彩虹挂在农场上空。" if shows_rainbow else (
        "窗外的雨突然停了，一道淡淡的彩虹挂在农场上空，屋里的光线也跟着亮了几分。"
    )
    alternate = "窗外的雨声渐渐停了。"
    monkeypatch.setattr(random_event.model_manager, "get_models", lambda: [
        {"id": "deepseek-flash", "model_name": "deepseek-flash", "api_key": "test-key"},
    ])

    async def model(messages, config, **kwargs):
        assert "剧情里的时段、天气和光照" in messages[0]["content"]
        return SimpleNamespace(text=json.dumps({
            "content": rainbow, "sunlight_evidence": evidence, "alternate_content": alternate,
        }, ensure_ascii=False))

    monkeypatch.setattr(random_event, "call_llm", model)
    request = random_event.RandomEventRequest(score=4, character_name="玉琪派", messages=[
        {"role": "assistant", "content": line} for line in dialogue
    ])

    assert await random_event.generate_random_event(request, "test-user") == (rainbow if shows_rainbow else alternate)


@pytest.mark.asyncio
async def test_dice_route_loads_twenty_visible_rounds_and_the_complete_owned_scene(tmp_path, monkeypatch):
    database = db.Database(str(tmp_path / "event-context.sqlite"))
    await database.init()
    await database.close()
    path = database.db_path
    jobs.initialize(path)
    daylight = "阳光透过云缝直照农场。"
    rounds = [
        (role, daylight if (i, j) == (18, 2) else f"第{i}轮第{j}条")
        for i in range(23)
        for j, role in enumerate(("user", "user", "assistant", "assistant", "assistant"))
    ]
    fields = {
        "scene_time": "深夜", "location": "农场小屋", "user_position": "坐在床沿",
        "character_position": "躺在床上", "contact": None, "surroundings": "窗外的雨势渐小",
        "interaction_mode": "virtual_roleplay", "item:杯子": "床头的杯子里还剩半杯水",
    }
    with sqlite3.connect(path) as conn:
        conn.row_factory = sqlite3.Row
        conn.executemany("INSERT INTO users (username,password) VALUES (?, 'fixture')", [("alice",), ("bob",)])
        conn.execute("""INSERT INTO conversations (id,character_id,user_id,title,timestamp)
            SELECT 'room','marble',id,'农场',1 FROM users WHERE username='alice'""")
        conn.executemany("""INSERT INTO messages (id,message_id,conversation_id,role,content,timestamp)
            VALUES (?,?,'room',?,?,?)""", [
            (f"m{i}", f"m{i}", role, content, i * 10) for i, (role, content) in enumerate(rounds)
        ])
        conn.execute("UPDATE messages SET is_hidden=1 WHERE message_id='m108'")
        conn.execute("UPDATE messages SET deleted_at=1 WHERE message_id='m109'")
        conn.execute("""INSERT INTO messages (id,message_id,conversation_id,role,content,timestamp)
            VALUES ('unshown','unshown','room','assistant','尚未显示的回复',1115)""")
        store = AgentMemoryStore(path, username="alice", character_id="marble", conversation_id="room")
        snapshot = autonomous_scene_state.load_scene(store)
        patch = autonomous_scene_state.validate_patch({
            "reset": False,
            "changes": {key: {"value": value, "source_message_ids": ["m0"]} for key, value in fields.items()},
        }, {"m0"}, initial=True)
        autonomous_scene_state.commit_scene(conn, store, snapshot, patch, [])

    monkeypatch.setattr(config, "DB_PATH", path)
    monkeypatch.setattr(autonomous_history, "pending_message_ids", lambda *args: {"unshown"})
    monkeypatch.setattr(random_event.model_manager, "get_models", lambda: [
        {"id": "deepseek-flash", "model_name": "deepseek-flash", "api_key": "test-key"},
    ])
    captured = []

    async def model(messages, model_config, **kwargs):
        captured.append(json.loads(messages[1]["content"]))
        return SimpleNamespace(text=json.dumps({
            "content": "农场上空出现彩虹。", "sunlight_evidence": daylight, "alternate_content": "窗外的雨声停了。",
        }, ensure_ascii=False))

    async def verify(token):
        return token if token in {"alice", "bob"} else None

    async def check_quota(username):
        return {"allowed": True}

    monkeypatch.setattr(random_event, "call_llm", model)
    monkeypatch.setattr(auth, "auth_token_verify", verify)
    monkeypatch.setattr(db, "get_membership_dao", lambda: SimpleNamespace(check_daily_quota=check_quota))
    app = FastAPI()
    app.include_router(chat.router)
    body = {
        "score": 4, "character_name": "玉琪派", "character_id": "marble", "conversation_id": "room",
        "through_message_id": "m112", "messages": [
            {"role": "assistant", "content": "客户端缓存", "message_id": "m112"},
            {"role": "user", "content": "你听到雨声了吗？", "message_id": "pending", "pending": True},
        ],
    }
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        owned = await client.post("/api/chat/random-event", json=body, headers={"X-Chat-Auth": "alice"})
        foreign = await client.post("/api/chat/random-event", json=body, headers={"X-Chat-Auth": "bob"})
        retracted = await client.post(
            "/api/chat/random-event", json={**body, "through_message_id": "m109", "messages": []},
            headers={"X-Chat-Auth": "alice"},
        )

    assert owned.status_code == foreign.status_code == retracted.status_code == 200
    assert owned.json() == {"content": "窗外的雨声停了。"}
    assert captured[0]["current_scene"] == {"revision": 1, "fields": {**fields, "location_building": "农场小屋"}}
    expected = [content for i, (_, content) in enumerate(rounds) if 20 <= i <= 112 and i not in {108, 109}]
    assert [message["content"] for message in captured[0]["messages"]] == [*expected, "你听到雨声了吗？"]
    assert "current_scene" not in captured[1]
    assert [message["content"] for message in captured[1]["messages"]] == ["客户端缓存", "你听到雨声了吗？"]
    assert [message["content"] for message in captured[2]["messages"]] == [text for _, text in rounds[10:108]]


@pytest.mark.parametrize("score", [0, 7, True, "4"])
def test_random_event_rejects_invalid_dice_score(score):
    with pytest.raises(ValidationError):
        random_event.RandomEventRequest(score=score, character_name="玉琪派", messages=[])


@pytest.mark.parametrize("kind", ["thought", "body_state", "visual", "story", "custom", "random_event"])
def test_chat_request_keeps_the_structured_instruction(kind):
    request = ChatRequest.model_validate({
        "messages": [{"role": "user", "content": "指令正文", "system_instruction": kind}],
    })

    assert current_system_instruction(request.messages) == {"kind": kind, "content": "指令正文"}
    assert request.messages[0].model_dump()["system_instruction"] == kind


@pytest.mark.asyncio
async def test_random_event_history_keeps_kind_and_body(tmp_path):
    database = db.Database(str(tmp_path / "random-event.sqlite"))
    try:
        await database.init()
        with sqlite3.connect(database.db_path) as conn:
            conn.execute("INSERT INTO users (username, password) VALUES ('test-user', 'fixture')")
        dao = ConversationsDAO(database)
        request = ChatRequest.model_validate({
            "messages": [{
                "role": "user",
                "content": "门廊外的风停了",
                "message_id": "event-1",
                "system_instruction": "random_event",
            }],
        })
        assert await dao.save_conversation(
            "test-user", "marble", {"id": "test-scene", "messages": [request.messages[0].model_dump(exclude_none=True)]},
        )
        history = (await dao.load_conversations("test-user", "marble"))[0]["messages"]
        assert history[0]["system_instruction"] == "random_event"
        assert history[0]["content"] == "门廊外的风停了"
    finally:
        await database.close()


def test_random_event_route_requires_account_quota_and_returns_only_content(monkeypatch):
    async def verify(token):
        return token if token in {"eligible", "out-of-quota"} else None

    async def check_quota(username):
        return {"allowed": username == "eligible"}

    async def generate(request, username):
        assert username == "eligible"
        assert request.score == 4
        return "门廊外的风渐渐停了。"

    monkeypatch.setattr(auth, "auth_token_verify", verify)
    monkeypatch.setattr(db, "get_membership_dao", lambda: SimpleNamespace(check_daily_quota=check_quota))
    monkeypatch.setattr(chat, "generate_random_event", generate)
    app = FastAPI()
    app.include_router(chat.router)
    client = TestClient(app)
    body = {"score": 4, "character_name": "玉琪派", "messages": []}

    assert client.post("/api/chat/random-event", json=body).status_code == 401
    assert client.post("/api/chat/random-event", json=body, headers={"X-Chat-Auth": "out-of-quota"}).status_code == 429
    response = client.post("/api/chat/random-event", json=body, headers={"X-Chat-Auth": "eligible"})
    assert response.status_code == 200
    assert response.json() == {"content": "门廊外的风渐渐停了。"}
