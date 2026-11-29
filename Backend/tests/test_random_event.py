import json
import sqlite3
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import ValidationError

from Backend import db
from Backend.chat_modules import random_event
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
    assert json.loads(messages[1]["content"]) == request.model_dump()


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
