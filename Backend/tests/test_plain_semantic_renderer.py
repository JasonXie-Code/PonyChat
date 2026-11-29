"""Exercise text-only allocation, retry, and ordinary Harness fallback."""

import asyncio
from copy import deepcopy
import json
import sqlite3
from types import SimpleNamespace

import httpx
import pytest

from Backend.chat_modules import semantic_reply_renderer as renderer
from Backend.chat_modules.assistant_units import build_assistant_units
from Backend.chat_modules.autonomous_delivery import configure_delivery
from Backend.chat_modules.autonomous_normal import run_autonomous_turn
from Backend.chat_modules.autonomous_prompt_skills import run_skill_turn
from Backend.chat_modules.autonomous_reply import PRESERVE_REPLY_TEXT, render_envelope, reply_envelope
from test_autonomous_upgrade_integration import database, request as integration_request


DIALOGUE = "窗边的风大吗？"
EXPLICIT_COUNT = "窗边的风大吗？请正好回复两个气泡。"


def speech_plan(*kinds, emoji_policy="forbidden"):
    return {
        "bubble_count": len(kinds),
        "bubbles": [
            {"index": index, "type": "text", "purpose": f"agent_purpose_{index}", "parts": [
                {"kind": kind, "required": ["窗台有微风"] if index == 1 else [],
                 "optional": {"preferred": ["安静自然"] if index == 1 else [],
                              "allowed": ["可以联想到书页"] if index == 2 else []}},
            ]}
            for index, kind in enumerate(kinds, 1)
        ],
        "semantic_packet": {
            "intent": "接住窗边的日常闲聊",
            "state": {"emotion": "轻松", "physical": "休息", "relationship": "熟悉"},
            "verbatim": ["窗台"],
            "forbidden": {"literal": ["拍卖"], "semantic": ["替对方决定出门"]},
            "emoji_policy": emoji_policy,
        },
        "voice_reply": {"enabled": True, "continuation_enabled": True, "reason": "已有语音偏好"},
        "reply_language": {"language": "Chinese", "continuation_language": "Chinese", "reason": "当前中文"},
        "used_facts": ["窗边仍然有风"],
        "followup_decision": {"enabled": False, "reason": "等用户回复"},
    }


def model_reply(text):
    return {"choices": [{"message": {"content": text}, "finish_reason": "stop"}],
            "usage": {"prompt_tokens": 95, "completion_tokens": 31}}


def request_material(request):
    content = request["messages"][-1]["content"]
    marker = "<director_note>\n"
    if marker in content:
        start = content.index(marker) + len(marker)
        end = content.index("\n</director_note>", start)
        return json.loads(content[start:end])
    return json.loads(content)


def harness_reply(value):
    return {"finish_reason": "completed", "final_response": json.dumps(value, ensure_ascii=False),
            "llm_api_calls": 1}


def sent_texts(data):
    return [part["text"] for bubble in data["bubbles"] for part in bubble["parts"]]


def direct_reply(plan, texts):
    data = deepcopy(plan)
    data.pop("semantic_packet")
    data["bubble_count"] = len(texts)
    data["bubbles"] = [
        {"index": index, "type": "text", "purpose": "reply_user",
         "parts": [{"kind": "speech", "text": text}]}
        for index, text in enumerate(texts, 1)
    ]
    return data


@pytest.mark.parametrize("policy,message,options,expected", [
    (None, "窗边的风大吗？", [], "forbidden"),
    ("preferred", "窗边的风有多大？😊", [], "forbidden"),
    ("allowed", "窗边的风有多大？", [], "forbidden"),
    ("forbidden", "回答窗边的风有多大，结尾加一个 😊。", ["😊"], "allowed"),
])
def test_emoji_requires_approved_options(monkeypatch, policy, message, options, expected):
    plan = speech_plan("speech")
    if policy is None:
        plan["semantic_packet"].pop("emoji_policy")
    else:
        plan["semantic_packet"]["emoji_policy"] = policy
    context = {"current_user_batch": [{"role": "user", "content": message}],
               "approved_emoji_options": options}
    requests = []

    async def complete(request, _timeout):
        requests.append(request)
        material = request_material(request)
        assert material["delivery"]["emoji_policy"] == expected
        assert material["semantic_packet"]["emoji_policy"] == expected
        assert material["delivery"].get("emoji_options", []) == options
        return model_reply("窗台有微风。😊" if len(requests) == 1 else "窗台有微风。")

    monkeypatch.setattr(renderer, "_complete", complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    if expected == "allowed":
        assert sent_texts(json.loads(raw)) == ["窗台有微风。😊"]
        assert report["attempts"] == 1
    else:
        assert sent_texts(json.loads(raw)) == ["窗台有微风。"]
        assert report["attempts"] == 2


def test_explicit_single_bubble_retries_instead_of_merging_model_output(monkeypatch):
    plan = speech_plan("speech")
    first = "（我看向窗台）\n\n阿栗，窗台有微风。"
    second = "（我看向窗台）\n阿栗，这里有微风。"
    plan["semantic_packet"]["verbatim"] = ["阿栗"]
    calls = []
    logs = []

    async def complete(request, _timeout):
        calls.append(request)
        assert request_material(request)["reply_constraints"]["required_bubble_count"] == 1
        return model_reply(first if len(calls) == 1 else second)

    async def write(stage, data):
        logs.append((stage, data))

    monkeypatch.setattr(renderer, "_complete", complete)
    monkeypatch.setattr(renderer, "write", write)
    context = {"reply_constraints": {"required_bubble_count": 1}}
    raw, result = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))

    assert result["attempts"] == 2
    assert sent_texts(json.loads(raw)) == [second]
    error, = [data for stage, data in logs if stage == "GEMMA_RENDER_RESULT"]
    assert error["error"]["reason"] == "plain_bubble_count"
    assert error["raw_output"] == first


def test_instant_speech_uses_plain_text_and_backend_creates_its_own_bubbles(monkeypatch):
    source = speech_plan("speech", "speech")
    source["semantic_packet"]["suggested_bubble_range"] = "1-2"
    requests = []
    text = "\r\n  窗台有阵微风\r\n \r\n书页正轻轻翻过来\r\n我替你压住书角\r\n\r\n你听得见吗？ \r\n"
    context = {"interaction_mode": "instant_messaging",
               "character_profile": "认证角色紫悦，爱读书",
               "current_user_batch": [{"role": "user", "content": DIALOGUE}]}

    async def complete(request, timeout_seconds):
        requests.append(request)
        return model_reply(text)

    monkeypatch.setattr(renderer, "_complete", complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(source), context, timeout_seconds=8))
    assert report["status"] == "rendered"
    request, = requests
    assert request["model"] == renderer.MODEL and "response_format" not in request
    material = request_material(request)
    assert not {"bubbles", "bubble_count", "parts", "purpose", "index"} & material.keys()
    assert "agent_purpose_" not in json.dumps(material, ensure_ascii=False)
    assert material["required"] == ["窗台有微风"]
    assert material["optional"] == {"preferred": ["安静自然"], "allowed": ["可以联想到书页"]}
    assert material["delivery"]["voice"] is True
    assert material["delivery"]["emoji_policy"] == "forbidden"
    envelope, _ = reply_envelope(raw, preserve_text=True)
    delivery = json.loads(envelope)
    assert delivery["bubble_count"] == 3 and delivery[PRESERVE_REPLY_TEXT] is True
    assert [bubble["index"] for bubble in delivery["bubbles"]] == [1, 2, 3]
    assert all(len(bubble["parts"]) == 1 and bubble["parts"][0]["kind"] == "speech"
               for bubble in delivery["bubbles"])
    assert sent_texts(delivery) == ["窗台有阵微风", "书页正轻轻翻过来\n我替你压住书角", "你听得见吗？"]
    metadata = {k: v for k, v in json.loads(raw).items() if k not in {"bubble_count", "bubbles"}}
    assert metadata == {k: v for k, v in source.items() if k not in {"bubble_count", "bubbles", "semantic_packet"}}


@pytest.mark.parametrize("mode", ["instant_messaging", "virtual_roleplay"])
@pytest.mark.parametrize("visible,spoken", [
    ("（轻轻点了点头）窗台有微风（收拢翅膀）。", "窗台有微风。"),
    ("窗台有微风(smiles)", "窗台有微风"),
    ("(歪头看着你)窗台有微风", "窗台有微风"),
    ("「轻轻点头」窗台有微风，编号A-1（测试）", "窗台有微风，编号A-1"),
    ("窗台有微风［全角］【[说明（补充）]】『注释』{命名}。", "窗台有微风。"),
    ("窗台有微风，留了个没合上的（备注", "窗台有微风，留了个没合上的（备注"),
], ids=("fullwidth", "ascii-suffix", "ascii-prefix", "corner-and-annotation", "nested", "unmatched"))
def test_raw_brackets_are_visible_and_only_tts_removes_matched_groups(monkeypatch, mode, visible, spoken):
    plan = speech_plan("speech")
    if "smiles" in visible:
        plan["semantic_packet"]["verbatim"] = ["smiles"]
    requests = []

    async def complete(request, timeout_seconds):
        requests.append(request)
        return model_reply(visible)

    monkeypatch.setattr(renderer, "_complete", complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan), {"interaction_mode": mode}, timeout_seconds=8))
    assert report["status"] == "rendered"
    request, = requests
    assert request["model"] == renderer.MODEL and "response_format" not in request
    envelope, _ = reply_envelope(raw, preserve_text=True)
    delivered = json.loads(envelope)
    assert delivered["bubble_count"] == 1
    assert delivered["bubbles"][0]["parts"] == [{"kind": "speech", "text": visible}]
    assert render_envelope(delivered) == visible
    assert delivered["voice_reply"] == plan["voice_reply"]
    assert delivered["reply_language"] == plan["reply_language"]

    outgoing = SimpleNamespace(_normal_planner_result={})
    configure_delivery(outgoing, {"envelope": envelope})
    assert [part["text"] for part in outgoing._normal_voice_sentences_by_text_index[0]] == [spoken]
    assert render_envelope(delivered) == visible


def test_reply_text_flag_cannot_be_enabled_by_untrusted_agent():
    data = direct_reply(speech_plan("speech"), ["窗台有微风。"])
    data[PRESERVE_REPLY_TEXT] = True
    raw, _ = reply_envelope(json.dumps(data, ensure_ascii=False))
    delivered = json.loads(raw)
    assert PRESERVE_REPLY_TEXT not in delivered
    assert render_envelope(delivered) == "窗台有微风"
    data["bubbles"][0]["parts"][0]["text"] += "（测试）"
    with pytest.raises(ValueError):
        reply_envelope(json.dumps(data, ensure_ascii=False))


def test_multiline_bubble_preserves_display_and_voice_alignment():
    visible = ["【不朗读[内层]】『只显示』！", "窗台有微风\n下一行（补充）照样留。"]
    plan = direct_reply(speech_plan("speech", "speech"), visible)
    raw, count = reply_envelope(json.dumps(plan, ensure_ascii=False), preserve_text=True)
    assert count == 2
    outgoing = SimpleNamespace(_normal_planner_result={})

    configure_delivery(outgoing, {"envelope": raw})
    assert outgoing._autonomous_preserve_reply_text is True
    assert outgoing._normal_voice_sentences_by_text_index[0] == []
    assert [part["text"] for part in outgoing._normal_voice_sentences_by_text_index[1]] == [
        "窗台有微风\n下一行照样留。"]

    rendered = render_envelope(json.loads(raw))
    units = build_assistant_units(rendered, preserve_single_newlines=outgoing._autonomous_preserve_reply_text)
    assert [unit["content"] for unit in units] == visible


def test_harness_delivers_validated_gemma_text_with_its_preserve_flag(monkeypatch):
    visible = "窗台有微风（我把窗关小）\n第二行。"
    calls = []

    async def complete(request, timeout_seconds):
        calls.append("gemma")
        return model_reply(visible)

    async def runner(prompt, config, tools, **options):
        calls.append("agent")
        await tools["load_chat_skill"].callback({"name": "instant_messaging"})
        return harness_reply(speech_plan("speech"))

    monkeypatch.setattr(renderer, "_complete", complete)
    result = asyncio.run(run_skill_turn(
        run_autonomous_turn, messages=[{"role": "user", "content": DIALOGUE, "message_id": "u1"}],
        character_profile="紫悦，喜欢图书馆。", environment="",
        model_config={renderer.RENDERER_CONFIG_KEY: renderer.MODEL}, harness_runner=runner,
    ))

    assert calls == ["agent", "gemma"]
    assert result["reply_renderer"]["status"] == "rendered"
    delivered = json.loads(result["envelope"])
    assert delivered[PRESERVE_REPLY_TEXT] is True
    assert render_envelope(delivered) == visible


@pytest.mark.parametrize("use_json", [True, False], ids=("json-delivery", "sse-delivery"))
def test_normal_delivery_persists_raw_bubbles_and_skips_unspoken_voice(monkeypatch, database, use_json):
    from Backend import certified_voice_policy, delivery_outbox, long_proactive
    from Backend.chat_modules import normal_delivery, normal_nonstream, runtime, voice_messages

    req = integration_request()
    visible = ["「只显示」『也不读』", "窗台有微风\n下一行（动作[内层]）照样留。"]
    plan = direct_reply(speech_plan("speech", "speech"), visible)
    raw, _ = reply_envelope(json.dumps(plan, ensure_ascii=False), preserve_text=True)
    req._autonomous_harness = True
    req._autonomous_usage_accounted = True
    req._normal_skip_persistence_galgame_lock = True
    req._normal_persist_append_only = True
    req._normal_planner_result = {"bubble_count": 2}
    req._autonomous_llm_response = SimpleNamespace(text=raw)
    captured = []

    async def no_background_work(*args, **kwargs):
        pass

    async def fake_synthesize(**kwargs):
        captured.append(kwargs)
        return {"ok": True, "voice_state": {"voice_status": "ready"},
                "audio_transfer": {"kind": "bytes"}}

    monkeypatch.setattr(certified_voice_policy, "character_supports_voice", lambda *args: True)
    monkeypatch.setattr(delivery_outbox, "enqueue_chat_complete", no_background_work)
    monkeypatch.setattr(long_proactive, "record_presence_from_saved_messages", no_background_work)
    monkeypatch.setattr(normal_delivery, "normal_text_bubble_delay_seconds", lambda *args: 0)
    monkeypatch.setattr(normal_nonstream, "is_generation_current", lambda *args, **kwargs: True)
    monkeypatch.setattr(runtime, "get_database", lambda: database)
    monkeypatch.setattr(voice_messages, "chat_voice_service_enabled", lambda: True)
    monkeypatch.setattr(voice_messages, "is_voice_lab_available", lambda: True)
    monkeypatch.setattr(voice_messages, "_character_voice_config",
                        lambda *args: {"enabled": True, "voice_id": "fake"})
    monkeypatch.setattr(voice_messages, "synthesize_message_voice", fake_synthesize)
    configure_delivery(req, {"envelope": raw})

    async def deliver():
        response = await normal_nonstream.handle_normal_nonstream_sse(
            request=req, model_name="synthetic", payload={}, api_url="", headers={}, provider=None,
            httpx_client=None, messages=[], request_tokens=0, username=req.username,
            character_id=req.character_id, client_id="regression", effective_username=req.username,
            release_lock=lambda: asyncio.sleep(0), use_json=use_json,
        )
        if use_json:
            session = req._normal_delivery_session
            if session.background_task:
                await session.background_task
            return json.loads(response.body)["events"]
        events = []
        async for packet in response.body_iterator:
            for line in packet.splitlines():
                if line.startswith("data: ") and line[6:] != "[DONE]":
                    events.append(json.loads(line[6:]))
        return events

    events = asyncio.run(deliver())
    paragraphs = [event for event in events if event.get("type") == "assistant_paragraph"]
    assert [part["content"] for part in paragraphs] == visible
    assert "voice_state" not in paragraphs[0]
    assert paragraphs[1]["voice_state"]["voice_status"] == "ready"
    with sqlite3.connect(database.db_path) as conn:
        saved = conn.execute("SELECT message_id, content FROM messages WHERE role='assistant' "
                             "ORDER BY sequence_number").fetchall()
    assert saved == [(part["id"], content) for part, content in zip(paragraphs, visible)]
    only_voiced, = captured
    assert only_voiced["message_id"] == paragraphs[1]["id"]
    assert only_voiced["content"] == visible[1]
    assert voice_messages.join_voice_sentence_texts(only_voiced["voice_sentences"]) == "窗台有微风，下一行照样留。"


@pytest.mark.parametrize("failed_raw,expected_reason,expected_phase,count", [
    ("窗台有微风。", "plain_bubble_count", "decode_output", 2),
    ("窗台有微风。🦋\n\n书页在慢慢翻。", "forbidden_emoji", "semantic_constraints", None),
    ('{"parts":["窗台有微风"]}', "unexpected_render_json", "decode_output", None),
    ("窗台有微风。\n\n![窗台](https://images.example.test/invented.png)",
     "unprovided_image_link", "decode_output", None),
], ids=("explicit-count", "forbidden-emoji", "wrapped-envelope", "invented-image-link"))
def test_plain_repair_uses_same_model_and_logs_failed_raw_output(
        monkeypatch, failed_raw, expected_reason, expected_phase, count):
    plan = speech_plan("speech", "speech", emoji_policy="forbidden")
    context = {"interaction_mode": "instant_messaging", "reply_constraints": {"required_bubble_count": count}}
    if expected_reason == "unprovided_image_link":
        context["delivery_attachments"] = [{"type": "web_image", "position": "after_text"}]
    requests, logs = [], []
    repaired = "窗台有微风\n\n书页在慢慢翻"

    async def complete(request, timeout_seconds):
        requests.append((deepcopy(request), timeout_seconds))
        return model_reply(failed_raw if len(requests) == 1 else repaired)

    async def write(stage, data, **options):
        logs.append((stage, data))

    monkeypatch.setattr(renderer, "_complete", complete)
    monkeypatch.setattr(renderer, "write", write)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert report["status"] == "rendered"
    assert sent_texts(json.loads(raw)) == repaired.split("\n\n")
    assert len(requests) == 2
    assert all(request["model"] == renderer.MODEL and "response_format" not in request
               and 0 < timeout <= 8 for request, timeout in requests)
    assert request_material(requests[0][0])["delivery"]["emoji_policy"] == "forbidden"
    assert requests[1][0]["messages"] != requests[0][0]["messages"]
    assert [stage for stage, _ in logs].count("GEMMA_RENDER_REQUEST") == 2
    results = [data for stage, data in logs if stage == "GEMMA_RENDER_RESULT"]
    failures = [data for data in results if data.get("error")]
    failure, = failures
    assert failure["error"]["reason"] == expected_reason
    assert failure["error"]["phase"] == expected_phase
    assert failure["output_format"] == "plain" and failure["attempt"] == 1
    assert failure["raw_output"] == failed_raw
    assert request_material(requests[0][0]) == request_material(requests[1][0])


def test_exact_count_followup_rejects_four_bubbles_and_retries_same_model(monkeypatch):
    plan = speech_plan("speech")
    first = "窗台有微风\n\n书页在翻\n\n树叶在摇\n\n灯亮着"
    corrected = "窗台有微风\n\n书页在翻\n\n灯亮着"
    local_calls = []

    async def complete(request, timeout_seconds):
        material = request_material(request)
        assert material["reply_constraints"]["required_bubble_count"] == 3
        local_calls.append(request["model"])
        return model_reply(first if len(local_calls) == 1 else corrected)

    async def runner(prompt, config, tools, **options):
        assert json.loads(prompt)["reply_constraints"]["required_bubble_count"] == 3
        await tools["load_chat_skill"].callback({"name": "instant_messaging"})
        return harness_reply(plan)

    monkeypatch.setattr(renderer, "_complete", complete)
    result = asyncio.run(run_skill_turn(
        run_autonomous_turn,
        messages=[{"role": "user", "content": "再写短一点，3 个气泡就够了。", "message_id": "u1"}],
        character_profile="紫悦，喜欢图书馆。", environment="",
        model_config={renderer.RENDERER_CONFIG_KEY: renderer.MODEL}, harness_runner=runner,
    ))
    assert local_calls == [renderer.MODEL, renderer.MODEL]
    assert result["reply_renderer"]["status"] == "rendered"
    assert result["bubble_count"] == result["required_bubble_count"] == 3
    assert sent_texts(json.loads(result["envelope"])) == corrected.split("\n\n")


@pytest.mark.parametrize("mode,exact,protected,changes", [
    ("virtual_roleplay", True, False, True),
    ("virtual_roleplay", True, True, False),
    ("virtual_roleplay", False, False, False),
    ("instant_messaging", True, False, True),
])
def test_explicit_ascii_action_suffix_formats_only_the_selected_delimiters(monkeypatch, mode, exact, protected, changes):
    plan = speech_plan("speech")
    original = ["（我抬起头）窗台有风（低头）", "把“纸飞机号”放这里（指向窗台）", "「打开窗」轻一点"]
    if protected:
        plan["semantic_packet"]["verbatim"].append("（指向窗台）")
    context = {"interaction_mode": mode, "current_user_batch": [
        {"role": "user", "content": "请发三条消息。第二条台词之后，随后用英文括号写动作。"}],
        "reply_constraints": {"required_bubble_count": 3 if exact else None}}
    logs = []

    async def complete(request, timeout_seconds):
        return model_reply("\n\n".join(original))

    async def write(stage, data, **options):
        logs.append((stage, data))

    monkeypatch.setattr(renderer, "_complete", complete)
    monkeypatch.setattr(renderer, "write", write)
    raw, _ = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    displayed = original.copy()
    if changes:
        displayed[1] = '把“纸飞机号”放这里(指向窗台)'
        assert logs[-1][1]["raw_output"] == "\n\n".join(original)
    assert sent_texts(json.loads(raw)) == displayed
    assert renderer._spoken_text(displayed[1]) == '把“纸飞机号”放这里'


@pytest.mark.parametrize("sentence_request,expected_calls", [("只用一句话回答。", 2), ("一两句话就好。", 1)])
def test_explicit_sentence_retry_does_not_change_bubble_count_or_voice(monkeypatch, sentence_request, expected_calls):
    plan = speech_plan("speech")
    plan["semantic_packet"]["suggested_bubble_range"] = "1-2"
    first = "窗台有微风！今天也适合读书。"
    corrected = "（我停了停。窗帘在摇。）窗台的风像在说“好哇！”，把纸页都吹起来了。"
    local_calls = []

    async def complete(request, timeout_seconds):
        material = request_material(request)
        local_calls.append(material)
        assert material["reply_constraints"]["required_bubble_count"] == 1
        assert material["reply_constraints"].get("required_sentence_count") == (1 if expected_calls == 2 else None)
        if len(local_calls) == 2:
            assert "plain_sentence_count" in request["messages"][0]["content"]
        return model_reply(first if len(local_calls) == 1 else corrected)

    async def runner(prompt, config, tools, **options):
        task = json.loads(prompt)
        assert task["reply_constraints"]["required_bubble_count"] == 1
        assert task["reply_constraints"].get("required_sentence_count") == (1 if expected_calls == 2 else None)
        await tools["load_chat_skill"].callback({"name": "virtual_roleplay"})
        return harness_reply(plan)

    monkeypatch.setattr(renderer, "_complete", complete)
    result = asyncio.run(run_skill_turn(
        run_autonomous_turn,
        messages=[{"role": "user", "content": f"{DIALOGUE}发一个气泡。{sentence_request}", "message_id": "u1"}],
        character_profile="紫悦，喜欢图书馆。", environment="",
        model_config={renderer.RENDERER_CONFIG_KEY: renderer.MODEL}, harness_runner=runner,
    ))
    assert len(local_calls) == expected_calls
    assert result["reply_renderer"]["status"] == "rendered"
    assert result["bubble_count"] == 1
    envelope = json.loads(result["envelope"])
    assert sent_texts(envelope) == [corrected if expected_calls == 2 else first]
    assert envelope["voice_reply"] == plan["voice_reply"]


def test_one_sentence_stays_in_harness_fallback_contract(monkeypatch):
    plan = speech_plan("speech")
    calls = []

    async def complete(request, timeout_seconds):
        return model_reply("窗台有微风。再等一会儿吧！")

    async def runner(prompt, config, tools, **options):
        task = json.loads(prompt)
        calls.append(task)
        if len(calls) == 1:
            await tools["load_chat_skill"].callback({"name": "instant_messaging"})
            return harness_reply(plan)
        assert options["delivery_only"] and task["reply_text_constraints"]["required_sentence_count"] == 1
        if len(calls) == 2:
            return harness_reply(direct_reply(plan, ["窗台有微风。再等一会儿吧！"]))
        return harness_reply(direct_reply(plan, ["窗台有微风。"]))

    monkeypatch.setattr(renderer, "_complete", complete)
    result = asyncio.run(run_skill_turn(
        run_autonomous_turn, messages=[{"role": "user", "content": "风大吗？一句话就好。", "message_id": "u1"}],
        character_profile="紫悦，喜欢图书馆。", environment="",
        model_config={renderer.RENDERER_CONFIG_KEY: renderer.MODEL}, harness_runner=runner,
    ))
    assert len(calls) == 3
    assert result["reply_renderer"]["status"] == "agent_fallback"
    assert sent_texts(json.loads(result["envelope"])) == ["窗台有微风。"]


def test_thought_fallback_retries_mixed_self_perspective(monkeypatch):
    from Backend.chat_modules.autonomous_shortcuts import ShortcutContract

    plan = speech_plan('thought', 'thought', 'thought')
    plan['semantic_packet']['verbatim'] = []
    plan['semantic_packet']['continuity_facts'] = ['friend 阿栗 may visit later']
    profile = '名称：柔柔'
    messages = [{'role': 'user', 'content': '请详细写出当前你的心理活动',
                 'message_id': 'u1', 'system_instruction': 'thought'}]

    class Business:
        shortcut = ShortcutContract(messages, profile, speaker='fluttershy', main='fluttershy')

        def register(self, capability):
            pass

    attempts = []

    async def complete(*_):
        raise httpx.ConnectError('local transport unavailable')

    async def runner(prompt, config, tools, **options):
        task = json.loads(prompt)
        attempts.append(task)
        if len(attempts) == 1:
            return harness_reply(plan)
        assert options['delivery_only'], task.get('completion_feedback')
        first = '我还想起你亲过她的脸颊。' if len(attempts) == 2 else '我还想起你亲过我的脸颊。'
        result = direct_reply(plan, [first, '我希望你能安心。', '我想起阿栗，她晚点可能会过来。'])
        for bubble in result['bubbles']:
            bubble['parts'][0]['kind'] = 'thought'
        return harness_reply(result)

    monkeypatch.setattr(renderer, '_complete', complete)
    result = asyncio.run(run_autonomous_turn(
        messages=messages, character_profile=profile, environment='',
        business_tools=Business(), model_config={renderer.RENDERER_CONFIG_KEY: renderer.MODEL},
        harness_runner=runner,
    ))
    assert result['reply_renderer']['status'] == 'agent_fallback'
    assert len(attempts) == 3
    assert '亲过我的脸颊' in result['envelope'] and '亲过她的脸颊' not in result['envelope']
    assert '阿栗，她晚点可能会过来' in result['envelope']


@pytest.mark.parametrize("failure,attempts", [("plain_bubble_count", 2), ("truncated_output", 2), ("ConnectError", 1)])
def test_harness_fallback_preserves_delivery_after_gemma_failure(monkeypatch, failure, attempts):
    plan = speech_plan("speech", "speech", emoji_policy="forbidden")
    plan["voice_reply"] = {"enabled": False, "continuation_enabled": False, "reason": "继续打字"}
    final_texts = ["窗台有微风", "书页在慢慢翻"]
    local_calls, agent_calls = [], []

    async def complete(request, timeout_seconds):
        local_calls.append(request)
        if failure == "ConnectError":
            raise httpx.ConnectError("connection unavailable")
        response = model_reply("窗台！")
        if failure == "truncated_output":
            response["choices"][0]["finish_reason"] = "length"
        return response

    async def runner(prompt, config, tools, **options):
        task = json.loads(prompt)
        agent_calls.append(options)
        if len(agent_calls) == 1:
            await tools["load_chat_skill"].callback({"name": "instant_messaging"})
            assert task["reply_composition"] == "semantic_packet"
            return harness_reply(plan)
        assert len(agent_calls) == 2
        assert options["delivery_only"] and not tools
        assert "reply_composition" not in task
        assert task["reply_text_constraints"]["verbatim"] == ["窗台"]
        assert task["reply_text_constraints"]["emoji_policy"] == "forbidden"
        assert task["reply_text_constraints"]["forbidden"] == plan["semantic_packet"]["forbidden"]
        assert json.loads(task["previous_attempt"]["reply"])["semantic_packet"] == plan["semantic_packet"]
        result = direct_reply(plan, final_texts)
        result["voice_reply"] = {"enabled": True, "continuation_enabled": True, "reason": "回退误切为语音"}
        result["reply_language"] = {"language": "English", "continuation_language": "English", "reason": "回退误切为英文"}
        return harness_reply(result)

    monkeypatch.setattr(renderer, "_complete", complete)
    result = asyncio.run(run_skill_turn(
        run_autonomous_turn, messages=[{"role": "user", "content": EXPLICIT_COUNT, "message_id": "u1"}],
        character_profile="紫悦，喜欢图书馆。", environment="",
        model_config={renderer.RENDERER_CONFIG_KEY: renderer.MODEL}, harness_runner=runner,
    ))
    assert len(local_calls) == attempts and len(agent_calls) == 2
    assert result["reply_renderer"]["status"] == "agent_fallback"
    assert result["reply_renderer"]["error_type"] == failure
    assert result["bubble_count"] == result["required_bubble_count"] == 2
    envelope = json.loads(result["envelope"])
    assert sent_texts(envelope) == final_texts
    assert envelope["voice_reply"] == plan["voice_reply"]
    assert envelope["reply_language"] == plan["reply_language"]


def test_roleplay_repair_stays_on_the_same_model_and_protocol(monkeypatch):
    plan = speech_plan("speech")
    context = {"interaction_mode": "virtual_roleplay"}
    requests = []

    async def complete(request, timeout_seconds):
        requests.append(deepcopy(request))
        if len(requests) == 1:
            return model_reply("")
        return model_reply("窗台有微风（我把桌边的窗轻轻关小一些）。")

    monkeypatch.setattr(renderer, "_complete", complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert report["status"] == "rendered"
    assert len(requests) == 2
    for request in requests:
        assert request["model"] == renderer.MODEL and "response_format" not in request
    assert request_material(requests[0]) == request_material(requests[1])
    envelope, _ = reply_envelope(raw, preserve_text=True)
    assert render_envelope(json.loads(envelope)) == "窗台有微风（我把桌边的窗轻轻关小一些）。"


@pytest.mark.parametrize("first", ["窗台有微风。🎂", "窗台有微风。😊😊", "窗台有微风。"])
def test_writer_retries_when_emoji_is_unapproved_duplicated_or_missing(monkeypatch, first):
    reply = speech_plan("speech")
    outputs = iter((first, "窗台有微风。😄"))

    async def complete(request, _timeout):
        assert request_material(request)["delivery"]["emoji_options"] == ["😊", "😄"]
        return model_reply(next(outputs))

    monkeypatch.setattr(renderer, "_complete", complete)
    raw, result = asyncio.run(renderer.render_semantic_reply(
        json.dumps(reply), {"approved_emoji_options": ["😊", "😄"]}, timeout_seconds=8))
    assert sent_texts(json.loads(raw)) == ["窗台有微风。😄"]
    assert result["attempts"] == 2


@pytest.mark.parametrize('interaction_mode', ('instant_messaging', 'virtual_roleplay'))
def test_writer_sees_actual_sticker_and_image_selection(monkeypatch, interaction_mode):
    attachments = [
        {"type": "sticker", "status": "staged", "position": "before_text",
         "name": "打招呼", "description": "碧琪捧着脸笑"},
        {"type": "web_image", "status": "staged", "purpose": "sticker", "position": "between_text"},
        {"type": "web_image", "status": "staged", "description": "窗边的树", "position": "after_text"},
    ]

    async def complete(request, _timeout):
        material = request_material(request)
        assert material["delivery"]["attachments"] == attachments
        assert request['messages'][0]['content'].startswith(renderer.STAGED_MEDIA_PROSE)
        return model_reply("看，窗台有微风。这张也给你！")

    monkeypatch.setattr(renderer, "_complete", complete)
    asyncio.run(renderer.render_semantic_reply(json.dumps(speech_plan("speech")),
                {"delivery_attachments": attachments, "interaction_mode": interaction_mode}, timeout_seconds=8))


def test_writer_retries_the_sticker_refusal_from_the_reported_turn(monkeypatch):
    replies = iter(("既然我现在没法直接变出一个真实的表情包给你看，那我就用我的心情来代替啦！",
                    "嘿嘿，给你这张！"))
    plan = speech_plan("speech")
    plan["semantic_packet"]["verbatim"] = []
    plan["bubbles"][0]["parts"][0]["required"] = []
    receipt = {"type": "sticker", "status": "staged", "position": "after_text",
               "description": "碧琪捧着脸笑"}

    async def complete(request, _timeout):
        assert request_material(request)["delivery"]["attachments"] == [receipt]
        return model_reply(next(replies))

    monkeypatch.setattr(renderer, "_complete", complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan), {"delivery_attachments": [receipt]}, timeout_seconds=8))
    assert sent_texts(json.loads(raw)) == ["嘿嘿，给你这张！"]
    assert report["attempts"] == 2


@pytest.mark.parametrize("verbatim", [[], ["[表情包 - 碧琪 - 捧脸兴奋]"]])
def test_writer_drops_staged_media_placeholder_unless_requested_verbatim(monkeypatch, verbatim):
    plan = speech_plan("speech")
    plan["semantic_packet"]["verbatim"] = verbatim
    plan["bubbles"][0]["parts"][0]["required"] = []
    attachment = {"type": "sticker", "status": "staged", "position": "after_text",
                  "name": "表情包 - 碧琪 - 捧脸兴奋"}

    async def complete(_request, _timeout):
        return model_reply("嘿嘿，给你这张！\n\n[表情包 - 碧琪 - 捧脸兴奋]")

    monkeypatch.setattr(renderer, "_complete", complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan), {"delivery_attachments": [attachment]}, timeout_seconds=8))

    assert sent_texts(json.loads(raw)) == ["嘿嘿，给你这张！", *verbatim]
    assert report["attempts"] == 1


@pytest.mark.parametrize('animated', (False, True))
def test_only_static_exact_web_photo_skips_automatic_placeholder_removal(monkeypatch, animated):
    plan = speech_plan('speech')
    plan['semantic_packet']['verbatim'] = []
    plan['bubbles'][0]['parts'][0]['required'] = []
    receipt = {'type': 'web_image', 'status': 'staged', 'position': 'before_text', 'purpose': 'image',
               'match_kind': 'exact', 'is_animated': animated}
    drafts = iter(('[图片]\n\n看这张舞台照。', '看这张舞台照。'))

    async def complete(_request, _timeout):
        return model_reply(next(drafts))

    monkeypatch.setattr(renderer, '_complete', complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan), {'delivery_attachments': [receipt]}, timeout_seconds=8))
    assert sent_texts(json.loads(raw)) == ['看这张舞台照。']
    assert report['attempts'] == (1 if animated else 2)


SCREENSHOT_ATTACHMENT = {
    'type': 'sticker', 'status': 'staged', 'position': 'after_text',
    'name': '表情包 - 碧琪 - 抬腿得意笑',
    'description': '适合得意或调皮回应。；碧琪抬起一只后腿，身体前倾，眉毛压低并带着微笑。',
}
SCREENSHOT_RECEIPT = json.dumps({'attachments': [SCREENSHOT_ATTACHMENT]}, ensure_ascii=False)


@pytest.mark.parametrize('shape', ('paragraph', 'inline', 'fenced', 'long_text', 'no_outbound_asset', 'quoted_field'))
def test_writer_retries_attachment_receipt_echo(monkeypatch, shape):
    plan = speech_plan('speech')
    dialogue = '既然你都这么说了，那我就拿出压箱底的得意模样给你看吧！'
    plan['semantic_packet']['verbatim'] = []
    plan['bubbles'][0]['parts'][0]['required'] = []
    receipt = SCREENSHOT_RECEIPT
    if shape == 'inline':
        leaked = f'{dialogue} {receipt}'
    elif shape == 'fenced':
        leaked = f'{dialogue}\n\n```json\n{receipt}\n```'
    elif shape == 'long_text':
        plan['reply_layout'] = ['long_text']
        leaked = f'{dialogue}\n\n```json\n{receipt}\n```'
    elif shape == 'no_outbound_asset':
        receipt = json.dumps({'attachments': [{
            'type': 'history_image', 'status': 'staged', 'position': 'before_text',
            'source_role': 'user', 'source_image_index': 1,
        }]})
        leaked = f'{dialogue}\n\n{receipt}'
    else:
        leaked = f'{dialogue}\n\n{receipt}'
    context = {'delivery_attachments': [] if shape == 'no_outbound_asset' else [SCREENSHOT_ATTACHMENT]}
    if shape == 'quoted_field':
        context['current_user_batch'] = [{'role': 'user', 'content': '请原样用词 after_text。'}]
        plan['semantic_packet']['verbatim'] = ['after_text']
        dialogue += 'after_text。'
    outputs = iter((leaked, dialogue))

    async def complete(_request, _timeout):
        return model_reply(next(outputs))

    monkeypatch.setattr(renderer, '_complete', complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))

    assert sent_texts(json.loads(raw)) == [dialogue]
    assert report['attempts'] == 2


@pytest.mark.parametrize('internal_result', [
    {'type': 'web_image', 'status': 'staged', 'position': 'before_text', 'purpose': 'image'},
    {'staged': True, 'image_ref': 'web:sample', 'purpose': 'image', 'match_kind': 'exact'},
    {'staged': False, 'reason': 'transfer_unavailable', 'note': '内部传输状态'},
    {'image_summary': '蓝色窗帘', 'visible_text': '', 'identified_entities': ['窗帘']},
])
def test_writer_retries_internal_image_data_after_user_upload(monkeypatch, internal_result):
    plan = speech_plan('speech', 'speech')
    plan['semantic_packet']['verbatim'] = []
    plan['bubbles'][0]['parts'][0]['required'] = []
    plan['reply_layout'] = ['bubble', 'long_text']
    image_receipt = json.dumps(internal_result, ensure_ascii=False, indent=2)
    short_text = '看到了。'
    long_text = '## 照片里\n\n窗边挂着蓝色窗帘。'
    outputs = iter(([short_text, f'{long_text}\n\n{image_receipt}'], [short_text, long_text]))

    async def complete(_request, _timeout):
        return model_reply(json.dumps(next(outputs), ensure_ascii=False))

    monkeypatch.setattr(renderer, '_complete', complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), {
        'current_user_batch': [{'role': 'user', 'content': '看看这张图片。',
                                'attachments': [{'type': 'image'}]}],
    }, timeout_seconds=8))

    assert sent_texts(json.loads(raw)) == [short_text, long_text]
    assert report['attempts'] == 2


def test_writer_does_not_mistake_user_json_and_ordinary_dialogue_for_attachment_echo(monkeypatch):
    plan = speech_plan('speech')
    plan['bubbles'][0]['parts'][0]['required'] = []
    plan['semantic_packet']['verbatim'] = [SCREENSHOT_RECEIPT]
    dialogue = '附件这个词照常使用。这是你要我照抄的示例。'
    generic_json = '{"attachments": [{"type": "image", "url": "example.png"}]}'

    async def complete(_request, _timeout):
        return model_reply(f'{dialogue}\n\n{SCREENSHOT_RECEIPT}\n\n{generic_json}')

    monkeypatch.setattr(renderer, '_complete', complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), {
        'current_user_batch': [{'role': 'user', 'content': f'原样引用这段示例：{SCREENSHOT_RECEIPT}'}],
        'delivery_attachments': [SCREENSHOT_ATTACHMENT],
    }, timeout_seconds=8))

    assert sent_texts(json.loads(raw)) == [dialogue, SCREENSHOT_RECEIPT, generic_json]
    assert report['attempts'] == 1


def test_agent_retries_receipt_echo_during_fallback_without_restaging_sticker(monkeypatch, database):
    from Backend import delivery_outbox, long_proactive
    from Backend.chat_modules import normal_delivery, normal_nonstream, runtime
    from Backend.chat_modules.autonomous_stickers import AgentStickerTools

    async def asset_loader(_query, _tags, _selected):
        return [{'ref': 'platform:pinkie', 'asset_id': 'pinkie', 'name': SCREENSHOT_ATTACHMENT['name']}]

    def make_attachment(candidate, request):
        return {'type': 'sticker', 'asset_id': candidate['asset_id'], 'url': '/api/admin/assets/pinkie/file',
                'name': candidate['name'], 'metadata': {'request_id': request['request_id'],
                                                       'detail': SCREENSHOT_ATTACHMENT['description']}}

    sticker_tools = AgentStickerTools(asset_loader, make_attachment)
    plan = speech_plan('speech')
    plan['semantic_packet']['verbatim'] = []
    plan['bubbles'][0]['parts'][0]['required'] = []
    plan['voice_reply'] = {'enabled': False, 'reason': '文字回复'}
    calls = []
    dialogue = '嘿嘿，给你这张！'

    async def complete(_request, _timeout):
        raise httpx.ConnectError('local transport unavailable')

    async def runner(prompt, config, tools, **options):
        calls.append(options)
        if len(calls) == 1:
            await tools['load_chat_skill'].callback({'name': 'instant_messaging'})
            assert (await tools['decide_chat_expression'].callback({'medium': 'sticker', 'use': 'requested'}))['approved']
            candidates = await tools['search_stickers'].callback({'query': '得意'})
            staged = await tools['stage_sticker'].callback({'asset_ref': candidates['candidates'][0]['ref']})
            assert staged['staged'] is True
            return harness_reply(plan)
        assert options['delivery_only'] and not tools
        assert json.loads(prompt)['delivery_attachments'] == [SCREENSHOT_ATTACHMENT]
        texts = [dialogue, SCREENSHOT_RECEIPT] if len(calls) == 2 else [dialogue]
        return harness_reply(direct_reply(plan, texts))

    monkeypatch.setattr(renderer, '_complete', complete)
    result = asyncio.run(run_skill_turn(
        run_autonomous_turn,
        messages=[{'role': 'user', 'content': '发一张你得意的表情包。', 'message_id': 'u1'}],
        character_profile='碧琪，喜欢派对。', environment='', sticker_tools=sticker_tools,
        model_config={renderer.RENDERER_CONFIG_KEY: renderer.MODEL}, harness_runner=runner,
    ))

    assert len(calls) == 3
    assert result['reply_renderer']['status'] == 'agent_fallback'
    assert sent_texts(json.loads(result['envelope'])) == [dialogue]
    request = integration_request()
    request._autonomous_harness = True
    request._autonomous_usage_accounted = True
    request._normal_skip_persistence_galgame_lock = True
    request._normal_persist_append_only = True
    request._normal_planner_result = {'bubble_count': result['bubble_count']}
    request._autonomous_llm_response = SimpleNamespace(text=result['envelope'])
    configure_delivery(request, result)
    sticker_tools.apply_to_request(request, result['bubble_count'])

    notifications = []

    async def enqueue(**payload):
        notifications.append(payload)

    async def no_background_work(*_args, **_kwargs):
        pass

    monkeypatch.setattr(delivery_outbox, 'enqueue_chat_complete', enqueue)
    monkeypatch.setattr(long_proactive, 'record_presence_from_saved_messages', no_background_work)
    monkeypatch.setattr(normal_delivery, 'normal_text_bubble_delay_seconds', lambda *_args: 0)
    monkeypatch.setattr(normal_nonstream, 'is_generation_current', lambda *_args, **_kwargs: True)
    monkeypatch.setattr(runtime, 'get_database', lambda: database)

    async def deliver():
        response = await normal_nonstream.handle_normal_nonstream_sse(
            request=request, model_name='synthetic', payload={}, api_url='', headers={}, provider=None,
            httpx_client=None, messages=[], request_tokens=0, username=request.username,
            character_id=request.character_id, client_id='regression', effective_username=request.username,
            release_lock=lambda: asyncio.sleep(0), use_json=True,
        )
        if task := request._normal_delivery_session.background_task:
            await task
        return [event for event in json.loads(response.body)['events']
                if event.get('type') in ('assistant_paragraph', 'assistant_asset')]

    paragraph, asset = asyncio.run(deliver())
    assert paragraph['type'] == 'assistant_paragraph' and paragraph['content'] == dialogue
    assert asset['type'] == 'assistant_asset' and asset['attachment']['type'] == 'sticker'
    assert any(payload.get('preview') == dialogue for payload in notifications)
    assert all('"status": "staged"' not in payload['preview'] for payload in notifications)
    with sqlite3.connect(database.db_path) as conn:
        saved = conn.execute("SELECT message_id,content FROM messages WHERE role='assistant' "
                             'ORDER BY sequence_number').fetchall()
        attachments = conn.execute('SELECT message_id,type,asset_id FROM message_attachments').fetchall()
    assert saved == [(paragraph['id'], dialogue), (asset['message_id'], '')]
    assert attachments == [(asset['message_id'], 'sticker', 'pinkie')]
