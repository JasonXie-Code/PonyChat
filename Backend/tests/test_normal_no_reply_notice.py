"""Tests for structured normal-chat no-reply signals across all 4 kinds."""
from __future__ import annotations

import asyncio
import json
from types import SimpleNamespace

import pytest
from fastapi.responses import JSONResponse

from Backend.chat_modules import service
from Backend.chat_modules.no_reply_notice import (
    build_no_reply_fields,
    build_no_reply_hint,
    classify_no_reply_kind,
    extract_clean_no_reply_fields,
)
from Backend.chat_modules.normal_nonstream import handle_normal_nonstream_sse
from Backend.chat_modules.normal_speaker import run_normal_user_speaker_intent_router
from Backend.chat_modules.service_impl.chat_request_helpers import (
    handle_requested_normal_reply_speakers_if_needed,
)
from Backend.utils import ChatMessage, ChatRequest


async def _collect_sse_events(response) -> list[dict]:
    events = []
    async for chunk in response.body_iterator:
        text = chunk.decode("utf-8") if isinstance(chunk, bytes) else str(chunk)
        for line in text.splitlines():
            if not line.startswith("data:"):
                continue
            payload = line[5:].strip()
            if payload and payload != "[DONE]":
                events.append(json.loads(payload))
    return events


def test_all_four_no_reply_kinds_and_hints():
    # 1. character_silence
    fields = build_no_reply_fields(
        reason="INTERNAL_REASONING: Twilight is annoyed and chooses to ignore user for now",
        character_name="紫悦",
    )
    assert fields == {
        "no_reply": True,
        "no_reply_kind": "character_silence",
        "no_reply_hint": "紫悦看到了消息，但暂时没有回复",
    }
    assert "INTERNAL_REASONING" not in fields["no_reply_hint"]
    assert "annoyed" not in fields["no_reply_hint"]

    # character_silence fallback when name missing or machine ID
    anon_req = SimpleNamespace(
        character_id="char_9f8a7b6c5d",
        _normal_speaker_character_id="char_9f8a7b6c5d",
        _normal_speaker_character_name="char_9f8a7b6c5d",
        messages=[],
    )
    anon_fields = build_no_reply_fields(reason="character wants quiet time", request=anon_req)
    assert anon_fields == {
        "no_reply": True,
        "no_reply_kind": "character_silence",
        "no_reply_hint": "对方看到了消息，但暂时没有回复",
    }

    # 2. user_stop (via reason and via explicit user stop message)
    stop_via_reason = build_no_reply_fields(
        reason="User explicitly asked to stop replying (secret prompt trace)",
        character_name="碧琪",
    )
    assert stop_via_reason == {
        "no_reply": True,
        "no_reply_kind": "user_stop",
        "no_reply_hint": "已按你的要求暂不回复",
    }
    assert "secret prompt trace" not in stop_via_reason["no_reply_hint"]

    stop_via_user_text = build_no_reply_fields(
        reason="respecting boundary",
        character_name="碧琪",
        user_text="先别回我了",
    )
    assert stop_via_user_text == {
        "no_reply": True,
        "no_reply_kind": "user_stop",
        "no_reply_hint": "已按你的要求暂不回复",
    }

    # 3. character_dead (named and fallback)
    dead_named = build_no_reply_fields(
        reason="character_already_dead",
        character_name="云宝",
    )
    assert dead_named == {
        "no_reply": True,
        "no_reply_kind": "character_dead",
        "no_reply_hint": "云宝已无法回应（@云宝 可唤起残响）",
    }
    dead_fallback = build_no_reply_fields(reason="character_already_dead")
    assert dead_fallback == {
        "no_reply": True,
        "no_reply_kind": "character_dead",
        "no_reply_hint": "对方已无法回应（@名字 可唤起残响）",
    }

    # 4. system_skip
    skip_fields = build_no_reply_fields(reason="handoff")
    assert skip_fields == {
        "no_reply": True,
        "no_reply_kind": "system_skip",
        "no_reply_hint": "本轮无角色回应",
    }
    empty_fields = build_no_reply_fields(reason="")
    assert empty_fields["no_reply_kind"] == "system_skip"
    assert empty_fields["no_reply_hint"] == "本轮无角色回应"


def test_raw_internal_reason_never_leaks_into_hint():
    leaks = [
        "RAW_SECRET_REASON_12345",
        "because user rejected romantic escalation in step 2",
        "角色内心很生气决定冷处理",
        "speaker router mode=stop",
        "character_already_dead",
        "handoff_to_guest_abc",
    ]
    for raw in leaks:
        fields = build_no_reply_fields(reason=raw, character_name="柔柔")
        assert raw not in fields["no_reply_hint"]
        assert fields["no_reply"] is True
        assert fields["no_reply_kind"] in {"character_silence", "user_stop", "character_dead", "system_skip"}
        assert fields["no_reply_hint"] == build_no_reply_hint(fields["no_reply_kind"], "柔柔")


@pytest.mark.parametrize("use_json", [True, False])
def test_normal_no_reply_response_emits_structured_fields_and_keeps_quota_clean(use_json):
    async def scenario():
        req = SimpleNamespace(
            character_id="pinkie",
            _normal_speaker_character_name="碧琪",
            messages=[SimpleNamespace(role="user", content="在吗", isHidden=False)],
        )
        dead_resp = service._normal_no_reply_response(
            use_json,
            reason="character_already_dead",
            save_ok=True,
            save_msg="saved",
            no_reply_kind="character_dead",
            request=req,
        )
        if use_json:
            body = json.loads(dead_resp.body)
            assert body["no_reply"] is True
            assert body["no_reply_kind"] == "character_dead"
            assert body["no_reply_hint"] == "碧琪已无法回应（@碧琪 可唤起残响）"
            events = body["events"]
        else:
            events = await _collect_sse_events(dead_resp)

        no_reply_evt = next(e for e in events if e.get("type") == "no_reply")
        done_evt = next(e for e in events if e.get("type") == "done")
        assert no_reply_evt["no_reply"] is True
        assert no_reply_evt["no_reply_kind"] == "character_dead"
        assert no_reply_evt["no_reply_hint"] == "碧琪已无法回应（@碧琪 可唤起残响）"
        assert done_evt["no_reply"] is True
        assert done_evt["no_reply_kind"] == "character_dead"
        assert done_evt["no_reply_hint"] == "碧琪已无法回应（@碧琪 可唤起残响）"

        # quota_exceeded keeps dedicated quota banner without adding a no_reply_hint pill
        quota_resp = service._normal_no_reply_response(
            use_json,
            reason="quota_exceeded",
            save_ok=True,
            quota_message="今日积分已用完",
        )
        if use_json:
            qbody = json.loads(quota_resp.body)
            assert "no_reply" not in qbody
            qevents = qbody["events"]
        else:
            qevents = await _collect_sse_events(quota_resp)
        assert any(e.get("type") == "quota_exceeded" for e in qevents)
        q_no_reply = next(e for e in qevents if e.get("type") == "no_reply")
        assert "no_reply_hint" not in q_no_reply

    asyncio.run(scenario())


@pytest.mark.parametrize(
    "speech_reason,user_text,expected_kind,expected_hint",
    [
        (
            "Internal: character stays silent after awkward remark",
            "你好呀",
            "character_silence",
            "星光熠熠看到了消息，但暂时没有回复",
        ),
        (
            "character respects boundary",
            "别回我了",
            "user_stop",
            "已按你的要求暂不回复",
        ),
        (
            "handoff",
            "你觉得呢",
            "system_skip",
            "本轮无角色回应",
        ),
    ],
)
def test_normal_nonstream_zero_bubble_emits_structured_no_reply(
    monkeypatch, speech_reason, user_text, expected_kind, expected_hint
):
    from Backend.chat_modules import autonomous_service, normal_nonstream

    async def fake_persist(request, model_name, full_text, started, **kwargs):
        assert kwargs.get("persist_user_only") is True
        return True, "ok", []

    async def fake_delivery(request, effective_username):
        return "", 10, 2

    async def fake_finish_delivery(request):
        return None

    async def fake_release():
        return None

    monkeypatch.setattr(normal_nonstream, "run_conversation_persistence", fake_persist)
    monkeypatch.setattr(normal_nonstream, "is_generation_current", lambda *a, **kw: True)
    monkeypatch.setattr(autonomous_service, "autonomous_delivery_content", fake_delivery)
    monkeypatch.setattr(autonomous_service, "finalize_autonomous_memory", lambda *a, **kw: [])
    monkeypatch.setattr("Backend.chat_modules.post_reply_state.finish_delivery", fake_finish_delivery)

    req = SimpleNamespace(
        username="tester",
        character_id="starlight",
        conversation_id="conv_1",
        mode="normal",
        messages=[SimpleNamespace(role="user", content=user_text, message_id="u1", isHidden=False)],
        crisis_hotline_enabled=False,
        _autonomous_harness=True,
        _autonomous_memory_store=None,
        _normal_speaker_character_name="星光熠熠",
        _normal_planner_result={"bubble_count": 0, "speech_reason": speech_reason},
        _autonomous_llm_response=SimpleNamespace(
            text=json.dumps({"bubble_count": 0, "bubbles": [], "no_reply_reason": speech_reason})
        ),
    )

    async def scenario():
        resp = await handle_normal_nonstream_sse(
            request=req,
            model_name="test-model",
            payload={},
            api_url="",
            headers={},
            provider=None,
            httpx_client=None,
            messages=[],
            request_tokens=10,
            username="tester",
            character_id="starlight",
            client_id="single",
            effective_username="tester",
            release_lock=fake_release,
            active_model={},
            use_json=True,
        )
        body = json.loads(resp.body)
        assert body["no_reply"] is True
        assert body["no_reply_kind"] == expected_kind
        assert body["no_reply_hint"] == expected_hint
        assert speech_reason not in body["no_reply_hint"]
        done_evt = body["events"][-1]
        assert done_evt["type"] == "done"
        assert done_evt["no_reply"] is True
        assert done_evt["no_reply_kind"] == expected_kind
        assert done_evt["no_reply_hint"] == expected_hint

    asyncio.run(scenario())


def test_multi_speaker_handoff_suppresses_intermediate_no_reply_and_all_silent_emits_clean_notice(monkeypatch):
    async def fake_release():
        return None

    async def fake_persist(r, *, client_id):
        return None

    monkeypatch.setattr(service, "_persist_android_normal_user_delta", fake_persist)
    monkeypatch.setattr(service, "_normal_user_active_for_role_handoff", lambda req: True)

    async def allow_handoff(req, reply_id, *, current_reply_id):
        return True

    monkeypatch.setattr(service, "_normal_handoff_target_allowed", allow_handoff)

    # Case 1: main is silent & hands off to guest, guest replies -> NO no_reply event in final output
    async def handle_handoff_replies(child, *args, **kwargs):
        if child.reply_character_id == "main":
            return JSONResponse({
                "events": [
                    {
                        "type": "no_reply",
                        "reason": "handoff",
                        "no_reply": True,
                        "no_reply_kind": "system_skip",
                        "no_reply_hint": "本轮无角色回应",
                    },
                    {"type": "save_status", "success": True},
                    {"type": "normal_handoff_request", "reply_character_id": "guest", "reason": "guest speaks"},
                    {"type": "done", "no_reply": True, "no_reply_kind": "system_skip", "no_reply_hint": "本轮无角色回应"},
                ]
            })
        return JSONResponse({
            "events": [
                {"type": "assistant_paragraph", "id": "a1", "content": "我来回啦！", "index": 0, "total": 1},
                {"type": "save_status", "success": True},
                {"type": "done"},
            ]
        })

    monkeypatch.setattr(service, "handle_chat_request", handle_handoff_replies)

    async def run_case_1():
        req = ChatRequest(
            username="tester",
            character_id="main",
            conversation_id="conv_1",
            mode="normal",
            messages=[ChatMessage(role="user", content="你觉得呢", message_id="u1")],
        )
        resp = await service._handle_normal_multi_speaker_request(
            request=req,
            reply_character_ids=["main"],
            x_client_id="android",
            x_chat_auth="tok",
            active_model={},
            use_json_protocol=True,
            release_lock=fake_release,
        )
        body = json.loads(resp.body)
        assert "no_reply" not in body
        assert not any(e.get("type") == "no_reply" for e in body["events"])
        assert any(e.get("type") == "assistant_paragraph" and e.get("content") == "我来回啦！" for e in body["events"])

    asyncio.run(run_case_1())

    # Case 2: all speakers in group turn skip -> emits clean system_skip no_reply
    async def handle_all_silent(child, *args, **kwargs):
        return JSONResponse({
            "events": [
                {
                    "type": "no_reply",
                    "reason": "group_chat_skip",
                    "no_reply": True,
                    "no_reply_kind": "system_skip",
                    "no_reply_hint": "本轮无角色回应",
                },
                {"type": "save_status", "success": True},
                {"type": "done"},
            ]
        })

    monkeypatch.setattr(service, "handle_chat_request", handle_all_silent)

    async def run_case_2():
        req = ChatRequest(
            username="tester",
            character_id="main",
            conversation_id="conv_1",
            mode="normal",
            messages=[ChatMessage(role="user", content="你们聊", message_id="u2")],
        )
        resp = await service._handle_normal_multi_speaker_request(
            request=req,
            reply_character_ids=["main", "guest"],
            x_client_id="android",
            x_chat_auth="tok",
            active_model={},
            use_json_protocol=True,
            release_lock=fake_release,
        )
        body = json.loads(resp.body)
        assert body["no_reply"] is True
        assert body["no_reply_kind"] == "system_skip"
        assert body["no_reply_hint"] == "本轮无角色回应"
        assert body["events"][-1]["type"] == "done"
        assert body["events"][-1]["no_reply"] is True
        assert extract_clean_no_reply_fields(body["events"]) == {
            "no_reply": True,
            "no_reply_kind": "system_skip",
            "no_reply_hint": "本轮无角色回应",
        }

    asyncio.run(run_case_2())


def test_speaker_intent_router_mode_stop_returns_user_stop_no_reply(monkeypatch):
    from Backend.chat_modules import normal_speaker

    async def fake_llm(payload, cfg, **kwargs):
        return SimpleNamespace(text=json.dumps({"mode": "stop", "reply_character_ids": [], "reason": "用户明确要求暂停"}))

    async def fake_load_char(username, cid):
        return {"id": cid, "name": "苹果嘉儿"}

    async def fake_persist(request, model_name, full_text, started, **kwargs):
        assert kwargs.get("persist_user_only") is True
        return True, "saved", []

    released = []

    async def fake_release():
        released.append(True)

    async def noop(*args, **kwargs):
        return []

    monkeypatch.setattr(normal_speaker, "call_llm_payload", fake_llm)
    monkeypatch.setattr(normal_speaker, "load_owned_visible_character", fake_load_char)
    monkeypatch.setattr("Backend.chat_modules.runtime.run_conversation_persistence", fake_persist)

    req = ChatRequest(
        username="tester",
        character_id="applejack",
        conversation_id="conv_stop",
        mode="normal",
        messages=[
            ChatMessage(role="assistant", content="你好", speaker_character_id="guest1", speaker_name="珍奇"),
            ChatMessage(role="user", content="先都别回我了", message_id="u_stop"),
        ],
    )
    req._normal_autonomous_harness_requested = False

    async def scenario():
        cfg = SimpleNamespace(
            model_manager=SimpleNamespace(
                get_model_for_task=lambda task: {"api_key": "k", "model_name": "router-model"},
                get_active_model=lambda: {"api_key": "k", "model_name": "router-model"},
            )
        )
        resp = await handle_requested_normal_reply_speakers_if_needed(
            req,
            "android",
            "tok",
            {"api_key": "k", "model_name": "router-model"},
            True,
            fake_release,
            "tester",
            "applejack",
            "android",
            cfg,
            SimpleNamespace(info=lambda *a, **kw: None, warning=lambda *a, **kw: None),
            lambda r: [],
            noop,
            noop,
            run_normal_user_speaker_intent_router,
            lambda *a: None,
            None,
        )
        assert isinstance(resp, JSONResponse)
        body = json.loads(resp.body)
        assert body["no_reply"] is True
        assert body["no_reply_kind"] == "user_stop"
        assert body["no_reply_hint"] == "已按你的要求暂不回复"
        assert released == [True]

    asyncio.run(scenario())


def test_classify_no_reply_kind_does_not_false_positive_stop_on_normal_messages():
    assert classify_no_reply_kind("character is shy", user_text="你别回去了，再留一会儿吧") == "character_silence"
    assert classify_no_reply_kind("character paused", user_text="别停下来，继续讲故事") == "character_silence"
