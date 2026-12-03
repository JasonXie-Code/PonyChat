"""Exercise the semantic renderer's local model and delivery contract."""

import asyncio
from copy import deepcopy
import json

import pytest

from Backend.chat_modules import semantic_reply_renderer as renderer


def agent_plan():
    return {
        "bubble_count": 2,
        "bubbles": [
            {"index": 1, "type": "text", "purpose": "report_result", "parts": [
                {"kind": "action", "required": [], "optional": {"preferred": [], "allowed": []}},
                {"kind": "speech", "required": ["已查到 42 份"],
                 "optional": {"preferred": ["表达轻微惊喜"], "allowed": ["用清单打比方"]}},
            ]},
            {"index": 2, "type": "text", "purpose": "invite_followup", "parts": [
                {"kind": "speech", "required": [], "optional": {"preferred": [], "allowed": ["按日期整理"]}},
            ]},
        ],
        "semantic_packet": {
            "intent": "报告实际搜索结果，再提出下一步",
            "state": {"emotion": "轻快", "physical": "精神", "relationship": "友好"},
            "verbatim": ["42"],
            "forbidden": {"literal": ["全网最低"], "semantic": ["声称已经下单"]},
        },
        "voice_reply": {"enabled": False, "continuation_enabled": False, "reason": "text"},
        "reply_language": {"language": "Chinese", "continuation_language": "Chinese", "reason": "user"},
        "used_facts": ["工具返回 42 份"],
        "scene_patch": {"reset": False, "changes": {}},
        "followup_decision": {"enabled": False, "reason": "wait"},
        "image_observation": {"image_summary": "记事本", "visible_text": "", "identified_entities": []},
    }


def model_response(content):
    return {"choices": [{"message": {"content": content}}], "usage": {"total_tokens": 123}}


def extract_director_note(request):
    content = request["messages"][-1]["content"]
    marker = "<director_note>\n"
    if marker in content:
        start = content.index(marker) + len(marker)
        end = content.index("\n</director_note>", start)
        return json.loads(content[start:end])
    return json.loads(content)


def test_renderer_replaces_agent_layout_and_exposes_only_real_context(monkeypatch):
    calls = []
    logs = []
    source = agent_plan()
    source["semantic_packet"]["writing_preferences"] = ["用户本轮称呼用小松鼠"]
    source["semantic_packet"]["state"]["relationship"] = "保持朋友之间轻松熟悉的距离"
    raw = json.dumps(source, ensure_ascii=False)
    context = {
        "character_profile": "认证角色柔柔，善于观察小动物",
        "recent_raw_messages": [{"role": "assistant", "content": "我记下了上一次的数目"}],
        "current_user_batch": [{"role": "user", "content": "今天搜到多少份了？"}],
        "interaction_mode": "instant_messaging",
        "relationship_state": {"relationship_stage": "familiar"},
        "personal_preferences": "此处是面板原文",
        "response_style_guidance": "此处是 Agent 的完整风格规则",
    }
    before = deepcopy(context)
    texts = ["咦，有 42 份呢。（试算）", "我可以帮你按日期排一下。"]

    async def complete(request, timeout_seconds):
        calls.append((request, timeout_seconds))
        return model_response("\n\n".join(texts))

    async def write(stage, data):
        logs.append((stage, data))

    monkeypatch.setattr(renderer, "_complete", complete)
    monkeypatch.setattr(renderer, "write", write)
    output, report = asyncio.run(renderer.render_semantic_reply(raw, context, timeout_seconds=8))
    final = json.loads(output)
    expected = deepcopy(source)
    expected.pop("semantic_packet")
    expected["bubbles"] = [
        {"index": index, "type": "text", "purpose": "answer_user",
         "parts": [{"kind": "speech", "text": value}]} for index, value in enumerate(texts, 1)
    ]
    assert final == expected
    assert context == before
    assert report["status"] == "rendered"
    request, timeout_seconds = calls[0]
    assert len(calls) == 1 and 0 < timeout_seconds <= 8
    assert request["model"] == renderer.MODEL
    assert "response_format" not in request
    material = extract_director_note(request)
    assert not {"interaction_mode", "parts", "bubbles", "writing_guidance",
                "personal_preferences", "response_style_guidance", "relationship_state"} & material.keys()
    assert "sexual_language_style" not in material
    assert material["semantic_packet"]["writing_preferences"] == ["用户本轮称呼用小松鼠"]
    assert material["semantic_packet"]["state"]["relationship"] == "保持朋友之间轻松熟悉的距离"
    assert [m["role"] for m in request["messages"]] == ["system", "user", "assistant", "user"]
    assert "我记下了上一次的数目" in request["messages"][2]["content"]
    assert "今天搜到多少份了？" in request["messages"][3]["content"]
    assert renderer.INSTANT_WRITING in request["messages"][0]["content"]
    assert renderer.ROLEPLAY_WRITING not in request["messages"][0]["content"]
    assert "【本轮描写人称】" not in request["messages"][0]["content"]
    assert logs == [("GEMMA_RENDER_REQUEST", {
        "kind": "gemma_render_request", "status": "dispatching", "model": request["model"],
        "output_format": "plain", "attempt": 1,
        "system_prompt": request["messages"][0]["content"],
        "participants": {"user": {"reference": "用户"}, "assistant": {"reference": "角色"}},
        "semantic_packet": material["semantic_packet"],
        "required": material["required"], "optional": material["optional"],
        "delivery": material["delivery"],
        "reply_language": material["reply_language"],
        "anatomy_constraints": renderer.INSTANT_ANATOMY,
        "system_instruction_type": None,
    })]
    wire = json.dumps(request["messages"], ensure_ascii=False)
    for value in ("认证角色柔柔", "上一次的数目", "今天搜到多少份了", "报告实际搜索结果",
                  "已查到 42 份", "表达轻微惊喜", "用清单打比方", "全网最低", "声称已经下单"):
        assert value in wire


@pytest.mark.parametrize(("message", "guidance"), [
    ("今天搜到多少份了？", "普通停顿用逗号、句号或断句"),
    ("今天搜到多少份了？别用破折号。", "台词和描写都不用破折号"),
    ("今天搜到多少份了？请用一个破折号。", "按本轮要求使用破折号"),
])
def test_writer_receives_resolved_punctuation_sentence(monkeypatch, message, guidance):
    async def complete(request, _timeout):
        system = request["messages"][0]["content"]
        assert "visible_punctuation_policy" not in extract_director_note(request)
        instructions = [line for line in system.splitlines() if line.startswith("标点：")]
        assert len(instructions) == 1 and guidance in instructions[0]
        return model_response("已经查到 42 份。")

    monkeypatch.setattr(renderer, "_complete", complete)
    context = {"current_user_batch": [{"role": "user", "content": message}]}
    _, result = asyncio.run(renderer.render_semantic_reply(json.dumps(agent_plan()), context, timeout_seconds=8))
    assert result["status"] == "rendered"


def test_writer_keeps_twenty_complete_rounds_and_the_current_user_message(monkeypatch):
    history = [
        message
        for index in range(1, 23)
        for message in (
            {"role": "user", "content": f"第{index}回合的问题"},
            {"role": "user", "content": f"第{index}回合的补充"},
            {"role": "assistant", "content": f"第{index}回合的答复"},
            {"role": "assistant", "content": f"第{index}回合的后半段"},
        )
    ]
    context = {"recent_raw_messages": history,
               "current_user_batch": [{"role": "user", "content": "今天搜到多少份了？"}]}

    async def complete(request, *_):
        rows = request["messages"]
        assert rows[0]["role"] == "system"
        assert len(rows[1:-1]) == 40
        for index, (question, answer) in enumerate(zip(rows[1:-1:2], rows[2:-1:2]), start=3):
            assert question == {"role": "user", "content": f"第{index}回合的问题\n\n第{index}回合的补充"}
            assert answer == {"role": "assistant", "content": f"第{index}回合的答复\n\n第{index}回合的后半段"}
        assert rows[-1]["role"] == "user" and rows[-1]["content"].startswith("今天搜到多少份了？")
        return model_response("目前有 42 份。")

    monkeypatch.setattr(renderer, "_complete", complete)
    _, report = asyncio.run(renderer.render_semantic_reply(json.dumps(agent_plan()), context, timeout_seconds=8))
    assert report["status"] == "rendered"


def test_writer_keeps_dialogue_context_without_exposing_current_or_old_system_instructions(monkeypatch):
    plan = agent_plan()
    plan["semantic_packet"]["writing_preferences"] = ["用英文括号描述停顿"]
    current_instruction = "本轮只用英文括号标记停顿，工程测试标记 CURRENT_INSTRUCTION"
    old_instruction = "旧指令工程测试标记 OLD_INSTRUCTION"
    current_dialogue = {"role": "user", "content": "查到了多少？"}
    quote_to_instruction = {"message_id": "old-command", "content": old_instruction}
    context = {
        "reply_constraints": {"system_instruction": {"kind": "custom", "content": current_instruction}},
        "recent_raw_messages": [
            {"role": "user", "content": old_instruction, "system_instruction": "custom", "message_id": "old-command"},
            {"role": "assistant", "content": "我去看一下。"},
        ],
        "current_user_batch": [
            {**current_dialogue, "quoted_message": quote_to_instruction},
            {"role": "user", "content": current_instruction, "system_instruction": "custom"},
        ],
    }

    async def complete(request, timeout_seconds):
        system = request["messages"][0]["content"]
        wire = json.dumps(request["messages"], ensure_ascii=False)
        material = extract_director_note(request)
        assert [m["role"] for m in request["messages"]] == ["system", "user", "assistant", "user"]
        assert request["messages"][2]["content"] == "我去看一下。"
        assert "查到了多少？" in request["messages"][3]["content"]
        assert material["semantic_packet"]["writing_preferences"] == ["用英文括号描述停顿"]
        assert "system_instruction" not in wire
        assert "CURRENT_INSTRUCTION" not in wire and "OLD_INSTRUCTION" not in wire
        return model_response("已经查到 42 份。")

    monkeypatch.setattr(renderer, "_complete", complete)
    _, result = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert result["status"] == "rendered"


def test_writer_distinguishes_current_group_speaker_from_prior_speakers(monkeypatch):
    calls = []
    group = {
        'main_character': {'id': 'twilight', 'name': '紫悦'},
        'current_speaker': {'id': 'pinkie', 'name': '碧琪'},
        'mention_only': True,
    }
    context = {
        'character_profile': '名称：碧琪',
        'group_chat': group,
        'recent_raw_messages': [
            {'role': 'assistant', 'content': '我在窗边听到了青色晚风。'},
            {'role': 'assistant', 'speaker_character_id': 'rarity', 'speaker_name': '珍奇', 'content': '我在沙发边。'},
        ],
        'current_user_batch': [{'role': 'user', 'content': '@碧琪'}],
        'interaction_mode': 'instant_messaging',
        'environment': '私聊原始资料只供 Agent 核对',
    }

    async def complete(request, timeout_seconds):
        calls.append(request)
        return model_response('听到了！紫悦说的是青色晚风，还有 42 份。')

    monkeypatch.setattr(renderer, '_complete', complete)
    _, result = asyncio.run(renderer.render_semantic_reply(json.dumps(agent_plan()), context, timeout_seconds=8))
    assert result['status'] == 'rendered'
    system = calls[0]['messages'][0]['content']
    wire = json.dumps(calls[0]['messages'], ensure_ascii=False)
    material = extract_director_note(calls[0])
    assert material['group_chat'] == group
    assert '碧琪' in system
    assert [m['role'] for m in calls[0]['messages']] == ['system', 'user', 'assistant', 'user']
    assert '[发言者：紫悦] 我在窗边听到了青色晚风。' in calls[0]['messages'][2]['content']
    assert '[发言者：珍奇] 我在沙发边。' in calls[0]['messages'][2]['content']
    assert '@碧琪' in calls[0]['messages'][3]['content']
    assert '只写当前发言角色' in system and '私聊原始资料' not in wire


@pytest.mark.parametrize("metadata", [{"no_reply_reason": "沉默"}, {"delivery_mode": "assets_only"}])
def test_empty_reply_skips_local_model_and_keeps_delivery_metadata(monkeypatch, metadata):
    async def complete(*args, **kwargs):
        pytest.fail("Zero-bubble delivery must skip local generation")

    monkeypatch.setattr(renderer, "_complete", complete)
    original = agent_plan()
    original.pop("semantic_packet")
    original.update(bubble_count=0, bubbles=[], **metadata)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(original), {}, timeout_seconds=8))
    assert json.loads(raw) == original
    assert report["status"] == "no_text"


@pytest.mark.parametrize("bad_field", [
    "missing_intent", "mixed_final_text", "missing_required", "blank_fact", "non_string_note",
    "legacy_optional_list", "invalid_forbidden", "non_boolean_anatomy",
])
def test_invalid_agent_plan_is_rejected_before_local_generation(monkeypatch, bad_field):
    async def complete(*args, **kwargs):
        pytest.fail("An invalid Agent plan must never reach the local model")

    monkeypatch.setattr(renderer, "_complete", complete)
    original = agent_plan()
    first_part = original["bubbles"][0]["parts"][0]
    if bad_field == "missing_intent":
        original["semantic_packet"].pop("intent")
    elif bad_field == "mixed_final_text":
        first_part["text"] = "这是 Agent 拟好的最终发言。"
    elif bad_field == "missing_required":
        first_part.pop("required")
    elif bad_field == "blank_fact":
        first_part["required"] = ["  "]
    elif bad_field == "non_string_note":
        first_part["optional"]["preferred"] = [False]
    elif bad_field == "legacy_optional_list":
        first_part["optional"] = []
    elif bad_field == "invalid_forbidden":
        original["semantic_packet"]["forbidden"]["semantic"] = "禁止捏造"
    elif bad_field == "non_boolean_anatomy":
        original["semantic_packet"]["needs_anatomy"] = "false"
    with pytest.raises(ValueError):
        asyncio.run(renderer.render_semantic_reply(json.dumps(original), {}, timeout_seconds=8))


@pytest.mark.parametrize("mode", ["instant_messaging", "virtual_roleplay"])
@pytest.mark.parametrize("needs_anatomy", [None, False, True])
def test_anatomy_detail_depends_on_mode_and_explicit_need(monkeypatch, mode, needs_anatomy):
    plan = agent_plan()
    if needs_anatomy is not None:
        plan["semantic_packet"]["needs_anatomy"] = needs_anatomy
    logs = []

    async def write(stage, data):
        if stage == "GEMMA_RENDER_REQUEST":
            logs.append(data)

    async def complete(request, *args):
        material = extract_director_note(request)
        system = request["messages"][0]["content"]
        if mode == "virtual_roleplay":
            assert "小马有四蹄无手指" in system
            assert "台词与动作符合各自当前形态" in system
        else:
            assert "【本轮描写人称】" not in system
        assert "needs_anatomy" not in material["semantic_packet"]
        assert renderer.MAMMARY_LOCATION_WRITING not in system
        expected = renderer.character_body if mode == "virtual_roleplay" or needs_anatomy else renderer.INSTANT_ANATOMY
        assert expected in system
        assert logs[0].get("anatomy_constraints") == expected
        return model_response("已经找到42份。")

    monkeypatch.setattr(renderer, "write", write)
    monkeypatch.setattr(renderer, "_complete", complete)
    _, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan), {"interaction_mode": mode}, timeout_seconds=8))
    assert report["attempts"] == 1


@pytest.mark.parametrize("mode", ["instant_messaging", "virtual_roleplay"])
@pytest.mark.parametrize("from_plan", [True, False])
def test_writer_gets_scoped_anatomy_for_the_current_contact(monkeypatch, mode, from_plan):
    source = agent_plan()
    source["semantic_packet"]["verbatim"] = []
    source["semantic_packet"]["physical_scene"] = {
        "character_position": "character's head rests against user's chest",
    }
    speech = "character reports the local temperature"
    if from_plan and mode == "virtual_roleplay":
        source["semantic_packet"]["physical_scene"]["contact"] = "the examination probe rests on character's mammary gland"
    elif from_plan:
        speech = "character reports whether the mammary ultrasound probe feels cold"
    source["bubbles"][0]["parts"][1]["required"] = [speech]
    current_text = "探头凉吗？" if from_plan else "放在乳腺附近的检查探头凉吗？"

    async def complete(request, timeout_seconds):
        system = request["messages"][0]["content"]
        assert renderer.MAMMARY_LOCATION_WRITING in system
        assert "后腹下方、两后腿之间" in system
        assert "各自的接触、支撑和触感分别归属" in system
        material = extract_director_note(request)
        if mode == "virtual_roleplay":
            assert material["semantic_packet"]["physical_scene"]["character_position"] == "character's head rests against user's chest"
        return model_response("探头碰到的地方有一点凉。")

    monkeypatch.setattr(renderer, "_complete", complete)
    _, report = asyncio.run(renderer.render_semantic_reply(json.dumps(source, ensure_ascii=False), {
        "interaction_mode": mode, "character_profile": "名称：玉琪派\n种族：陆马",
        "current_user_batch": [{"role": "user", "content": current_text}],
    }, timeout_seconds=8))
    assert report["attempts"] == 1


@pytest.mark.parametrize("optional", [
    {"preferred": [], "allowed": []},
    {"preferred": ["用小狗举例"], "allowed": ["追问对方想不想再听一个"]},
])
def test_fact_free_composition_can_ignore_or_replace_optional_suggestions(monkeypatch, optional):
    source = agent_plan()
    source.update(bubble_count=1, bubbles=[
        {"index": 1, "type": "text", "purpose": "respond", "parts": [
            {"kind": "speech", "required": [], "optional": optional},
        ]},
    ])
    source["semantic_packet"].update(intent="用比喻接话", verbatim=[])
    final = "好比招呼窗外的小鸟，平常一句过来，轻轻说就像在邀请它。"

    async def complete(request, timeout_seconds):
        material = extract_director_note(request)
        assert material["required"] == []
        expected_opt = {k: v for k, v in optional.items() if v}
        assert material.get("optional", {}) == expected_opt
        return model_response(final)

    monkeypatch.setattr(renderer, "_complete", complete)
    output, report = asyncio.run(renderer.render_semantic_reply(json.dumps(source), {}, timeout_seconds=8))
    assert report["status"] == "rendered"
    assert json.loads(output)["bubbles"][0]["parts"] == [{"kind": "speech", "text": final}]


@pytest.mark.parametrize("story, posture_only, explicit_facts", [
    (False, False, False), (True, False, False), (False, True, False), (False, True, True),
])
def test_writer_receives_agent_scene_without_stale_card(monkeypatch, story, posture_only, explicit_facts):
    source = agent_plan()
    scene = {"interaction_mode": "virtual_roleplay", "fields": {
        "location": {"value": "旧图书馆"},
        "user_position": {"value": "用户在屏风后", "source_message_ids": ["old"]},
        "interaction_mode": {"value": "virtual_roleplay"},
    }}
    current = {
        "location": "旧图书馆",
        "user_position": "用户已站在角色正面",
        "line_of_sight": "木屏风已移开，角色和用户面对面",
        "contact": None,
        "body_placements": [
            {"subject": "角色", "part": "左前蹄", "relation": "supported_by", "target": "脚凳表面"},
            {"subject": "角色", "part": "右前蹄", "relation": "near", "target": "用户的鞋尖"},
        ],
        "visible": ["用户的脸"],
        "not_visible": [],
        "visible_changes": ["用户移开屏风后，用户的脸进入角色视野"],
    }
    if posture_only:
        current["describe_posture_only"] = True
        source["semantic_packet"]["intent"] = "说明角色当前两只前蹄的位置"
        source["semantic_packet"]["forbidden"] = {
            "literal": [], "semantic": ["不添加新动作或无关神态"],
        }
        source["bubbles"][0]["parts"][1]["required"] = (
            ["角色的左前蹄由脚凳表面支撑", "角色的右前蹄在用户的鞋尖附近，没有碰到用户"]
            if explicit_facts else []
        )
    source["semantic_packet"]["physical_scene"] = current
    user_history = {"role": "user", "content": "我们刚走进图书馆。"}
    history = [user_history, {"role": "assistant", "content": "（我的左前蹄撑在绒垫上。）"}]
    current_request = [{"role": "user", "content": "请说明现在的姿势。"}]
    context = {"current_scene": scene, "interaction_mode": "virtual_roleplay", "recent_raw_messages": history,
               "current_user_batch": current_request, "character_profile": "名称：柔柔"}
    if story:
        context["story_shortcut_contract"] = "推进图书馆里的调查"
    model_text = "（合上记事本）“书上写着「已确认」，一共 42 份。”"

    async def complete(request, timeout_seconds):
        material = extract_director_note(request)
        wire = json.dumps(request["messages"], ensure_ascii=False)
        if posture_only:
            assert material["semantic_packet"]["physical_scene"] == {
                key: current[key]
                for key in ("location", "user_position", "contact", "line_of_sight", "body_placements")
            }
            assert material["semantic_packet"]["intent"] == "说明角色当前两只前蹄的位置"
            assert material["semantic_packet"]["forbidden"] == source["semantic_packet"]["forbidden"]
            assert material["required"] == [
                "角色的左前蹄由脚凳表面支撑",
                "角色的右前蹄在用户的鞋尖附近，没有碰到用户" if explicit_facts else "角色的右前蹄在用户的鞋尖附近",
            ]
            assert "optional" not in material
            assert [m["role"] for m in request["messages"]] == ["system", "user"]
            assert "我们刚走进图书馆。" not in wire and "请说明现在的姿势。" not in wire
        else:
            assert material["semantic_packet"]["physical_scene"] == current
            assert [m["role"] for m in request["messages"]] == ["system", "user", "assistant", "user"]
            assert request["messages"][1]["content"] == "我们刚走进图书馆。"
            assert request["messages"][2]["content"] == "（前文已回应）"
            assert "请说明现在的姿势。" in request["messages"][3]["content"]
            assert "我的左前蹄撑在绒垫上" not in wire
        assert material["confirmed_body_placements"] == ["角色的左前蹄由脚凳表面支撑", "角色的右前蹄在用户的鞋尖附近"]
        assert "current_scene" not in material
        assert "interaction_mode" not in material
        assert "source_message_ids" not in wire
        system = request["messages"][0]["content"]
        assert (renderer.ROLEPLAY_WRITING in system) == (not posture_only)
        assert (renderer.PHYSICAL_SCENE_WRITING in system) == (not posture_only)
        assert system.endswith(renderer.POSTURE_ONLY_WRITING if posture_only else renderer.BODY_PLACEMENT_WRITING)
        return model_response(model_text)

    monkeypatch.setattr(renderer, "_complete", complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(source), context, timeout_seconds=8))
    assert report["status"] == "rendered"
    assert json.loads(raw)["bubbles"][0]["parts"][0]["text"] == model_text
    assert scene["fields"]["interaction_mode"]["value"] == "virtual_roleplay"


def test_instant_writer_keeps_user_and_character_attribution_separate(monkeypatch):
    plan = agent_plan()
    plan["semantic_packet"]["verbatim"] = []
    plan["semantic_packet"]["intent"] = "用户自报名字为 Jason，随后请角色自我介绍"
    plan["bubbles"][0]["parts"][1]["required"] = ["角色住在小马镇"]
    current = [
        {"role": "user", "content": "我是 Jason"},
        {"role": "user", "content": "请你做一个的自我介绍"},
    ]

    async def complete(request, timeout_seconds):
        system = request["messages"][0]["content"]
        material = extract_director_note(request)
        assert "小呆" in system and "Jason" in system
        assert "我是 Jason" in request["messages"][-1]["content"]
        assert "请你做一个的自我介绍" in request["messages"][-1]["content"]
        assert material["semantic_packet"]["intent"] == plan["semantic_packet"]["intent"]
        assert material["required"] == ["角色住在小马镇"]
        assert "【台词和回忆中的归属】" not in system
        return model_response("你好，Jason！我叫小呆，住在小马镇。")

    monkeypatch.setattr(renderer, "_complete", complete)
    _, trace = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), {
        "interaction_mode": "instant_messaging",
        "character_profile": "名称：小呆",
        "user_profile": {"display_name": "Jason"},
        "recent_raw_messages": [{"role": "assistant", "content": "我叫你 Jason 可以吗？"}],
        "current_user_batch": current,
    }, timeout_seconds=8))
    assert trace["attempts"] == 1


def test_roleplay_uses_two_explicit_references_and_preserves_quotes(monkeypatch):
    plan = agent_plan()
    plan["semantic_packet"].update(
        description_self_pronoun_evidence="你自称「她」",
        description_user_pronoun_evidence="用「他」指代我",
        continuity_facts=["角色把地图推给用户，穗龙还想看看"],
        verbatim=["阿岚和柔柔"],
    )
    plan["bubbles"][0]["parts"][1]["required"] = ["角色邀请用户一起看地图"]
    context = {"interaction_mode": "virtual_roleplay", "character_profile": "名称：柔柔",
               "user_profile": {"display_name": "阿岚"}, "current_user_batch": [
                   {"role": "user", "content": "括号里你自称「她」，用「他」指代我。"},
               ]}

    async def complete(request, *_):
        system = request["messages"][0]["content"]
        material = extract_director_note(request)
        packet = material["semantic_packet"]
        assert packet["continuity_facts"] == plan["semantic_packet"]["continuity_facts"]
        assert packet["verbatim"] == ["阿岚和柔柔"]
        assert material["required_speech"] == ["角色邀请用户一起看地图"]
        assert "required" not in material
        assert "柔柔" in system and "阿岚" in system
        assert "用“她”指代当前角色" in system
        assert "用“他”指代自己" in system
        assert "回忆遵循本轮描写人称" in system
        assert "谁要事先知道" in system
        assert "description_self_pronoun_evidence" not in packet
        return model_response("（她把写着「阿岚和柔柔」的地图推给他。）你也一起来看看吧。")

    monkeypatch.setattr(renderer, "_complete", complete)
    _, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert report["status"] == "rendered"


@pytest.mark.parametrize("thought", [False, True])
def test_user_name_available_for_dialogue_and_explicit_thought(monkeypatch, thought):
    plan = agent_plan()
    context = {"interaction_mode": "virtual_roleplay", "character_profile": "名称：柔柔",
               "user_profile": {"display_name": "阿岚"}}
    plan["semantic_packet"]["writing_preferences"] = ["台词里自然喊一声阿岚"]
    plan["semantic_packet"]["state"]["emotion"] = "角色看到用户来了，很高兴"
    if thought:
        command = "写出心理活动，思考时用我的名字。"
        context.update(description_shortcut_contract="心理活动", description_kind="thought",
                       reply_constraints={"system_instruction": {"kind": "thought", "content": command}})

    async def complete(request, *_):
        system = request["messages"][0]["content"]
        material = extract_director_note(request)
        if thought:
            assert "本轮描写用“阿岚”指代自己" in system
            assert material["semantic_packet"]["state"]["emotion"] == "角色看到用户来了，很高兴"
            assert "阿岚" in system
            return model_response("我一想到阿岚就开心。\n\n我想起那 42 张纸。\n\n我希望阿岚能看看它们。")
        assert "阿岚" in system
        assert material["semantic_packet"]["writing_preferences"] == ["台词里自然喊一声阿岚"]
        return model_response("阿岚，你来看这 42 张纸。")

    monkeypatch.setattr(renderer, "_complete", complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert report["status"] == "rendered" and "阿岚" in raw


@pytest.mark.parametrize("placement", [
    {"subject": "柔柔", "part": "左前蹄", "relation": "supported_by"},
    {"subject": "柔柔", "part": "左前蹄", "relation": "supported_by", "target": " "},
    {"subject": "柔柔", "part": "左前蹄", "relation": "maybe", "target": "绒垫"},
])
def test_writer_rejects_incomplete_body_placement(placement):
    source = agent_plan()
    source["semantic_packet"]["physical_scene"] = {"body_placements": [placement]}

    with pytest.raises(ValueError, match=r"physical_scene\.body_placements"):
        asyncio.run(renderer.render_semantic_reply(json.dumps(source), {"interaction_mode": "virtual_roleplay"},
                                                   timeout_seconds=8))


def test_description_preserves_model_brackets_and_terminal_punctuation(monkeypatch):
    paragraphs = ["（我还记得那 42 份资料。）", "我的心里闪过(两种可能)\n我继续往下想。", "我默念「到明天再决定」。"]
    context = {"description_shortcut_contract": "描写心理活动", "description_kind": "thought"}

    async def complete(*args):
        return model_response("\n\n".join(paragraphs))

    monkeypatch.setattr(renderer, "_complete", complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(agent_plan()), context, timeout_seconds=8))
    envelope, _ = renderer.reply_envelope(raw, preserve_text=True)
    data = json.loads(envelope)
    assert report["attempts"] == 1
    assert [bubble["parts"][0]["kind"] for bubble in data["bubbles"]] == ["thought"] * 3
    expected = [paragraphs[0], f"（{paragraphs[1]}）", f"（{paragraphs[2]}）"]
    assert renderer.render_envelope(data) == "\n\n".join(expected)


def test_thought_writer_retries_mixed_self_perspective(monkeypatch):
    plan = agent_plan()
    plan['semantic_packet']['verbatim'] = []
    plan['semantic_packet']['state']['emotion'] = '用户亲过她的脸颊，她想安静地陪着对方。'
    context = {'description_shortcut_contract': '描写心理活动', 'description_kind': 'thought',
               'character_profile': '名称：柔柔'}
    attempts = []

    async def complete(request, *_):
        attempts.append(request['messages'][0]['content'])
        if len(attempts) == 1:
            return model_response('我想着你刚才亲过她的脸颊，于是她安静地留在旁边。\n\n我希望你能安心。\n\n我想和你再待一会儿。')
        return model_response('我还想着你亲过我的脸颊，心里软软的。\n\n我希望你能安心。\n\n我想和你再待一会儿。')

    monkeypatch.setattr(renderer, '_complete', complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert report['attempts'] == 2
    assert '角色的经历用“我”或“我的”' in attempts[1]
    assert '亲过我的脸颊' in raw and '亲过她的脸颊' not in raw


def test_thought_writer_accepts_named_third_party_from_production_turn(monkeypatch):
    plan = agent_plan()
    plan['semantic_packet']['verbatim'] = []
    plan['bubbles'][0]['parts'][1]['required'] = ['worried that 石青派 might ask about the visit']
    context = {'description_shortcut_contract': '描写心理活动', 'description_kind': 'thought',
               'character_profile': '名称：玉琪派'}
    thought = '最让我有些不安的还是石青派，她总是那么直率，我真担心她会发问'

    async def complete(request, *_):
        assert '先在同一段前文点明其姓名或明确称谓' in request['messages'][0]['content']
        return model_response(f'我很高兴你愿意来。\n\n我还有点紧张。\n\n{thought}')

    monkeypatch.setattr(renderer, '_complete', complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert report['status'] == 'rendered' and report['attempts'] == 1
    assert thought in raw


def test_thought_writer_accepts_third_party_titles_in_the_same_paragraph(monkeypatch):
    plan = agent_plan()
    plan['semantic_packet']['verbatim'] = []
    context = {'description_shortcut_contract': '描写心理活动', 'description_kind': 'thought'}

    async def complete(*_):
        return model_response('大姐总是很严厉，我有点担心她会多问。\n\n'
                              '妈妈要是看见了，她肯定会先愣一下。\n\n'
                              '邻居很热心，我想他会答应。')

    monkeypatch.setattr(renderer, '_complete', complete)
    _, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert report['attempts'] == 1


@pytest.mark.parametrize('character_name,user_name,name', [
    ('玉琪派', '阿岚', '玉琪派'),
    ('玉琪派', '阿岚', '阿岚'),
    ('月亮公主', '阿岚', '月亮公主'),
    ('玉琪派', '何老师', '何老师'),
])
def test_thought_writer_rejects_participant_names_as_third_party_antecedents(
        monkeypatch, character_name, user_name, name):
    plan = agent_plan()
    plan['semantic_packet'].update(verbatim=[], intent=f'think about user {user_name} and character {character_name}')
    context = {'description_shortcut_contract': '描写心理活动', 'description_kind': 'thought',
               'character_profile': f'名称：{character_name}', 'user_profile': {'display_name': user_name},
               'recent_raw_messages': [{'role': 'assistant', 'speaker_name': name, 'content': '在这儿。'}]}
    mixed = f'{name}觉得胸口发紧，她慢慢停下脚步。'
    outputs = iter([mixed, '我觉得胸口发紧。'])

    async def complete(*_):
        return model_response(f'{next(outputs)}\n\n我知道你就在旁边。\n\n我心里踏实了些。')

    monkeypatch.setattr(renderer, '_complete', complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert report['attempts'] == 2
    assert '我觉得胸口发紧' in raw and mixed not in raw


@pytest.mark.parametrize('first,second,third', [
    ('你亲过她的脸颊。', '我有一点紧张。', '我想起石青派，她大概会问。'),
    ('我想起石青派，她大概会问。', '你亲过她的脸颊。', '我有一点紧张。'),
    ('你亲过她的脸颊，后来我才想起石青派。', '我有一点紧张。', '我想要你陪一会儿。'),
    ('纸上写着「石青派」。你亲过她的脸颊。', '我有一点紧张。', '我想要你陪一会儿。'),
])
def test_thought_writer_requires_antecedent_in_earlier_prose_of_same_paragraph(monkeypatch, first, second, third):
    plan = agent_plan()
    plan['semantic_packet'].update(verbatim=[], continuity_facts=['石青派 might ask'])
    context = {'description_shortcut_contract': '描写心理活动', 'description_kind': 'thought',
               'character_profile': '名称：玉琪派'}
    outputs = iter(['\n\n'.join((first, second, third)), '你亲过我的脸颊。\n\n我有一点紧张。\n\n我想起石青派，她大概会问。'])

    async def complete(*_):
        return model_response(next(outputs))

    monkeypatch.setattr(renderer, '_complete', complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert report['attempts'] == 2
    assert '亲过我的脸颊' in raw and '亲过她的脸颊' not in raw


def test_thought_writer_grounds_recalled_dialogue_in_user_message(monkeypatch):
    plan = agent_plan()
    plan['semantic_packet']['verbatim'] = []
    plan['bubbles'][0]['parts'][1]['required'] = ['柔柔想起用户说过她自己来就好']
    context = {'description_shortcut_contract': '描写心理活动', 'description_kind': 'thought',
               'character_profile': '名称：柔柔', 'recent_raw_messages': [
                   {'role': 'user', 'content': '不用帮忙，我自己来就好。你在旁边歇一歇。'},
               ]}

    async def complete(request, *_):
        system = request['messages'][0]['content']
        assert '刚才说“我自己来”的是用户' in system
        assert '你说你自己来' in system
        return model_response('我记得你说你自己来。\n\n我心里很高兴。\n\n我愿意在旁陪着。')

    monkeypatch.setattr(renderer, '_complete', complete)
    raw, trace = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert trace['attempts'] == 1
    assert '你说你自己来' in raw


def test_surface_proposal_exposes_recipient_and_notice_in_first_prompt(monkeypatch):
    plan = agent_plan()
    plan['semantic_packet']['verbatim'] = []
    plan['bubbles'][0]['parts'][1]['required'] = ['柔柔提议用户把贴纸留在柔柔身上，并请用户先跟柔柔说一声']
    context = {'interaction_mode': 'virtual_roleplay', 'character_profile': '名称：柔柔',
               'current_user_batch': [{'role': 'user', 'content': '这次贴在本子上，下次有更好的去处吗？'}]}

    async def complete(request, *_):
        system = request['messages'][0]['content']
        assert '换去处，仍是留在表面' in system
        assert '可以留在我身上' in system
        assert '先跟我说一声' in system
        return model_response('可以留在我身上。你能不能先跟我说一声？')

    monkeypatch.setattr(renderer, '_complete', complete)
    raw, trace = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert trace['attempts'] == 1
    assert '留在我身上' in raw and '先跟我说一声' in raw


@pytest.mark.parametrize('explicit_self', [False, True])
def test_thought_perspective_respects_quotes_and_selected_person(monkeypatch, explicit_self):
    plan = agent_plan()
    literal = '她已经到图书馆了'
    plan['semantic_packet']['verbatim'] = [literal]
    command = '描写心理活动。'
    if explicit_self:
        evidence = '用「她」指代角色自己'
        command += evidence
        plan['semantic_packet']['description_self_pronoun_evidence'] = evidence
    context = {'description_shortcut_contract': '描写心理活动', 'description_kind': 'thought',
               'reply_constraints': {'system_instruction': {'kind': 'thought', 'content': command}}}
    prose = '她记得纸条上的那句话。' if explicit_self else '我记得朋友留下的纸条，也记得其他人的提醒。'

    async def complete(*_):
        return model_response(f'{prose}\n\n纸条原文是「{literal}」。\n\n我想起了紫悦。')

    monkeypatch.setattr(renderer, '_complete', complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert report['attempts'] == 1
    assert prose in raw and literal in raw


def test_thought_writer_uses_current_body_state_and_mental_material(monkeypatch):
    plan = agent_plan()
    physical = "前蹄已经离开铃绳，放回绒垫上"
    thoughts = {"preferred": ["想起刚才敲响风铃时的惊喜"], "allowed": ["希望以后还能再听一次"]}
    plan["bubbles"][0]["parts"] = [{"kind": "thought", "required": [], "optional": thoughts}]
    plan["bubbles"][1]["parts"] = [{"kind": "thought", "required": [],
                                    "optional": {"preferred": [], "allowed": []}}]
    plan["semantic_packet"].update(intent="描写此刻的念头", continuity_facts=["旧状态仍拉着铃绳"],
                                   physical_scene={"character_position": "旧状态仍拉着铃绳", "body_placements": []})
    plan["semantic_packet"]["state"]["physical"] = physical
    context = {"interaction_mode": "virtual_roleplay", "description_shortcut_contract": "心理描写",
               "description_kind": "thought", "recent_raw_messages": [{"role": "assistant", "content": "旧动作"}],
               "current_user_batch": [{"role": "user", "content": "当前指令原文"}]}

    async def complete(request, *_):
        system, payload = (row["content"] for row in request["messages"])
        material = extract_director_note(request)
        assert material["semantic_packet"]["state"]["physical"] == physical
        assert material["optional"] == thoughts
        assert [row["role"] for row in request["messages"]] == ["system", "user"]
        assert all(value not in payload for value in ("旧状态", "旧动作", "当前指令原文", "confirmed_body_placements"))
        assert renderer.DESCRIPTION_TARGET_WRITING["thought"] in system
        assert renderer.BODY_PLACEMENT_WRITING not in system
        assert "写出已给定的动作" not in system
        assert "自述符合自身形态" in system
        return model_response("我还记得那 42 次清脆的铃声。\n\n我心里还是觉得惊喜。\n\n真希望以后还能再听一次。")

    monkeypatch.setattr(renderer, "_complete", complete)
    _, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert report["status"] == "rendered"


def test_writer_receives_only_agent_continuity_facts(monkeypatch):
    plan = agent_plan()
    facts = ["目的地是碧琪的书房", "碧琪与用户曾在书房一起读故事"]
    plan["semantic_packet"]["continuity_facts"] = facts
    context = {
        "memory_fragments": {"inner_mind": [{"content": "private-memory-text"}]},
        "continuity_memory_matches": [{"content": "private-episode-text", "source_ref": "memory:opaque:1"}],
        "continuity_history_matches": [{"messages": [{"content": "private-old-raw-message"}]}],
        "current_user_batch": [{"role": "user", "content": "要不我们去你的书房继续读吧。"}],
    }

    async def complete(request, *_):
        material = extract_director_note(request)
        wire = json.dumps(request["messages"], ensure_ascii=False)
        assert material["semantic_packet"]["continuity_facts"] == facts
        assert material["required"] == ["已查到 42 份"]
        assert "continuity_memory_matches" not in material
        assert "continuity_history_matches" not in material
        assert "memory_fragments" not in material
        assert all(value not in wire
                   for value in ("private-memory-text", "private-episode-text", "memory:opaque:1",
                                 "private-old-raw-message"))
        return model_response("来我的书房吧，42 份资料够我们看一阵啦。")

    monkeypatch.setattr(renderer, "_complete", complete)
    _, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert report["status"] == "rendered"


@pytest.mark.parametrize('legacy_omit_reply_history', [None, True])
def test_writer_uses_inner_stance_without_receiving_private_journal(monkeypatch, legacy_omit_reply_history):
    plan = agent_plan()
    stance = 'character feels left out when user shares a familiar ritual with someone else'
    plan['semantic_packet']['intent'] = 'character answers whether character would feel jealous'
    plan['semantic_packet']['state']['inner_stance'] = stance
    if legacy_omit_reply_history:
        plan['semantic_packet']['omit_reply_history'] = legacy_omit_reply_history
    plan['semantic_packet']['verbatim'] = []
    plan['bubbles'] = [plan['bubbles'][1]]
    plan['bubbles'][0]['index'] = 1
    plan['bubble_count'] = 1
    context = {
        'character_profile': '紫悦，慢热，会在意共同留下来的小习惯',
        'calendar_memory': {'daily': [{'content': 'only-in-journal'}]},
        'memory_fragments': {'inner_mind': [{'content': 'only-in-fragments'}]},
        'interaction_mode': 'instant_messaging',
        'recent_raw_messages': [{'role': 'user', 'content': '如果有一天我和别的朋友有同样的习惯呢？'}],
        'current_user_batch': [{'role': 'user', 'content': '那你会嫉妒吗？'}],
    }

    async def complete(request, *_):
        assert extract_director_note(request)['semantic_packet']['state']['inner_stance'] == stance
        assert 'state.inner_stance' in request['messages'][0]['content']
        wire = json.dumps(request['messages'], ensure_ascii=False)
        assert 'only-in-journal' not in wire and 'only-in-fragments' not in wire
        assert '如果有一天我和别的朋友' in wire
        assert '那你会嫉妒吗？' in wire and 'omit_reply_history' not in wire
        return model_response('会有一点吧。我挺在意你愿不愿意跟我分享那些小事。')

    monkeypatch.setattr(renderer, '_complete', complete)
    output, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), context, timeout_seconds=8))
    assert report['status'] == 'rendered' and '会有一点' in output
    plan['semantic_packet']['state']['inner_stance'] = 'a' * 181
    with pytest.raises(ValueError, match='意图或状态格式无效'):
        renderer._plan(plan, include_physical_scene=False)


@pytest.mark.parametrize(("suggestion", "paragraph_count"), [
    ("1-2", 13), ("2-3", 7), ("3-5", 1), ("4-6", 2), ("7-9", 7),
])
def test_advisory_range_does_not_change_actual_paragraph_count(monkeypatch, suggestion, paragraph_count):
    calls = []
    paragraphs = [f"第 {index} 份资料。" for index in range(42, 42 + paragraph_count)]
    plan = agent_plan()
    plan["semantic_packet"]["suggested_bubble_range"] = suggestion

    async def complete(request, *args):
        calls.append(request)
        packet = extract_director_note(request)["semantic_packet"]
        assert packet.get("suggested_bubble_range") == (
            suggestion if suggestion in ("1-2", "2-3", "3-5", "4-6") else None)
        return model_response("\n\n".join(paragraphs))

    monkeypatch.setattr(renderer, "_complete", complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan), {"story_shortcut_contract": "承接当前剧情"}, timeout_seconds=8))
    envelope, count = renderer.reply_envelope(raw, preserve_text=True)
    assert report["attempts"] == len(calls) == 1
    assert count == paragraph_count
    assert renderer.render_envelope(json.loads(envelope)) == "\n\n".join(paragraphs)
    if paragraph_count > 6:
        with pytest.raises(ValueError):
            renderer.reply_envelope(raw)


def test_forbidden_emoji_except_current_user_verbatim(monkeypatch):
    plan = agent_plan()
    plan["semantic_packet"].update(verbatim=["收到啦😊"], emoji_policy="forbidden")
    message = {"role": "user", "content": "请原样发收到啦😊，别加其它表情。"}
    requests = []

    async def complete(request, *args):
        requests.append(request)
        material = extract_director_note(request)
        assert material["delivery"]["emoji_policy"] == "forbidden"
        assert material["delivery"]["emoji_verbatim"] == ["收到啦😊"]
        return model_response("收到啦😊🌟" if len(requests) == 1 else "收到啦😊")

    monkeypatch.setattr(renderer, "_complete", complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan), {"current_user_batch": [message]}, timeout_seconds=8))
    assert report["attempts"] == 2
    assert json.loads(raw)["bubbles"][0]["parts"][0]["text"] == "收到啦😊"
    packet = plan["semantic_packet"]
    assert renderer.reply_emoji_constraints(packet, [message], shortcut=True) == {"emoji_policy": "forbidden"}
    assert renderer.reply_emoji_constraints(
        packet, [{**message, "role": "assistant"}], shortcut=False) == {"emoji_policy": "forbidden"}


@pytest.mark.parametrize("content,error", [
    ("  \n\n ", "invalid_composition"),
    ('{"parts":["42"]}', "unexpected_render_json"),
    ("够了。\n\n已经找到。\n\n还可以分类。", "missing_verbatim"),
    ("4\n\n2\n\n还可以分类。", "missing_verbatim"),
    ('{"bubbles":[],"bubble_count":1}', "unexpected_render_json"),
])
def test_rejects_wrapped_protocol_and_loss_of_verbatim_values(monkeypatch, content, error):
    async def complete(*args, **kwargs):
        return model_response(content)

    monkeypatch.setattr(renderer, "_complete", complete)
    with pytest.raises(renderer.SemanticRenderError, match=f"^{error}$"):
        asyncio.run(renderer.render_semantic_reply(json.dumps(agent_plan()), {}, timeout_seconds=8))


@pytest.mark.parametrize("avoid_word", ["手指", "42"])
def test_advisory_avoid_word_does_not_override_dialogue_or_verbatim(monkeypatch, avoid_word):
    plan = agent_plan()
    plan["semantic_packet"]["forbidden"]["literal"] = [avoid_word]
    final = "已经找到42份。你用手指给我指一下哪份先看？"

    async def complete(request, *args):
        material = extract_director_note(request)
        assert material["semantic_packet"]["forbidden"]["literal"] == [avoid_word]
        return model_response(final)

    monkeypatch.setattr(renderer, "_complete", complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), {}, timeout_seconds=8))
    assert report["attempts"] == 1
    assert json.loads(raw)["bubbles"][0]["parts"][0]["text"] == final


def test_cancelled_local_render_does_not_fall_back_or_retry(monkeypatch):
    calls = []

    async def complete(*args, **kwargs):
        calls.append("local")
        raise asyncio.CancelledError

    monkeypatch.setattr(renderer, "_complete", complete)
    with pytest.raises(asyncio.CancelledError):
        asyncio.run(renderer.render_semantic_reply(json.dumps(agent_plan()), {}, timeout_seconds=8))
    assert calls == ["local"]


@pytest.mark.parametrize("renderer_available", [True, False])
def test_normal_harness_skills_use_semantic_contract_and_keep_staged_tool_result(
        monkeypatch, renderer_available):
    from Backend.chat_modules.autonomous_normal import run_autonomous_turn
    from Backend.chat_modules.autonomous_prompt_skills import run_skill_turn

    calls = []
    rendered = []
    source = agent_plan()

    async def complete(request, timeout_seconds):
        context = extract_director_note(request)
        system = request["messages"][0]["content"]
        assert "interaction_mode" not in context
        assert renderer.INSTANT_WRITING in system
        assert "帮我算一下 6*7" in request["messages"][-1]["content"]
        assert "柔柔喜欢观察小动物" in system
        assert all(val in system for val in ("小桥", "女性", "人类", "24岁"))
        rendered.append(context)
        if not renderer_available:
            raise TimeoutError
        return model_response("算出来了，是42。\n\n要不要记下来？")

    async def runner(prompt, config, tools, **options):
        task = json.loads(prompt)
        calls.append((task, tools, options))
        if len(calls) == 1:
            assert task["reply_composition"] == "semantic_packet"
            assert renderer.PLAN_CONTRACT_CORE in options["system_prompt"]
            await tools["load_chat_skill"].callback({"names": ["instant_messaging", "calculation"]})
            calculation = await tools["calculate_math"].callback({"task": "evaluate", "expression": "6*7"})
            assert calculation["value"] == "42"
            wire = source
        else:
            assert not renderer_available
            assert not tools and options["delivery_only"]
            assert not task.get("reply_composition")
            assert renderer.PLAN_CONTRACT_CORE not in options["system_prompt"]
            assert task["reply_text_constraints"] == {
                "description_user_reference": "你",
                "required": ["已查到 42 份"],
                "verbatim": source["semantic_packet"]["verbatim"],
                "forbidden": source["semantic_packet"]["forbidden"],
                "emoji_policy": "forbidden",
            }
            calculation = next(item["result"] for item in task["verified_observations"]
                               if item["tool"] == "calculate_math")
            assert calculation["value"] == "42"
            wire = deepcopy(source)
            wire.pop("semantic_packet")
            text = "算出来了，是四十二。" if len(calls) == 2 else "算出来了，是42。全网最低这种说法还没核实。"
            wire.update(bubble_count=1, bubbles=[
                {"index": 1, "type": "text", "purpose": "report_result",
                 "parts": [{"kind": "speech", "text": text}]},
            ])
        return {"finish_reason": "completed", "final_response": json.dumps(wire, ensure_ascii=False)}

    monkeypatch.setattr(renderer, "_complete", complete)
    result = asyncio.run(run_skill_turn(
        run_autonomous_turn, messages=[{"role": "user", "content": "帮我算一下 6*7", "message_id": "u1"}],
        character_profile="柔柔喜欢观察小动物", environment="",
        user_background={"display_name": "小桥", "gender": "女性", "species": "人类", "age": "24岁",
                         "birthday": "3月2日", "bio": "个人简介", "personal_setting": "详细设定", "email": "omitted"},
        model_config={renderer.RENDERER_CONFIG_KEY: renderer.MODEL}, harness_runner=runner,
    ))
    assert len(rendered) == 1
    assert len(calls) == (1 if renderer_available else 3)
    assert result["reply_renderer"]["status"] == ("rendered" if renderer_available else "agent_fallback")
    assert result["prompt_skills"]["reply_composer"] == (renderer.MODEL if renderer_available else "agent")
    assert sum(item["tool"] == "calculate_math" for item in result["tool_trace"]) == 1
    assert "算出来了，是42。" in result["envelope"]
    assert ("全网最低" in result["envelope"]) == (not renderer_available)
    assert result["output_format_repairs"] == (0 if renderer_available else 1)
    assert "semantic_packet" not in result["envelope"]


def test_writer_rejects_source_text_in_the_semantic_packet(monkeypatch):
    data = agent_plan()
    data["semantic_packet"]["source_verbatim"] = "未经核验的原文"

    async def complete(request, timeout_seconds):
        pytest.fail("原文不应进入 12B")

    monkeypatch.setattr(renderer, "_complete", complete)
    with pytest.raises(ValueError, match="语义包不能直接携带未经核验的原文"):
        asyncio.run(renderer.render_semantic_reply(json.dumps(data), {}, timeout_seconds=8))


def test_overlength_source_writer_gets_factual_points_without_copy_or_conflicting_order(monkeypatch):
    plan = agent_plan()
    plan["semantic_packet"]["verbatim"] = ["3000", "3001"]
    plan["semantic_packet"]["writing_preferences"] = ["先解释长度"]
    plan["bubbles"][0]["parts"][1]["required"] = ["青石桥周日开放", "全文有3001字"]
    text = "青石桥周日开放。\n\n原文有3001字，超过了3000字的上限。"

    async def complete(request, _timeout):
        messages = request["messages"]
        material = json.loads(messages[1]["content"])
        assert "先解释长度" not in messages[1]["content"]
        assert material["summary_points"] == ["青石桥周日开放"]
        assert material["coverage"] == "full"
        assert material["source_characters"] == 3001
        assert "source_verbatim" not in material
        return model_response(text)

    monkeypatch.setattr(renderer, "_complete", complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {"overlength_source_summary": {"characters": 3001, "coverage": "full"}},
        timeout_seconds=8,
    ))
    result = json.loads(raw)
    assert report["status"] == "rendered"
    assert [b["parts"][0]["text"] for b in result["bubbles"]] == text.split("\n\n")


@pytest.mark.parametrize("shortcut", [None, "story", "visual"])
def test_instant_chat_does_not_receive_physical_roleplay_scene(monkeypatch, shortcut):
    source = agent_plan()
    source["semantic_packet"]["physical_scene"] = {"not_visible": "不应进入渲染器的错误格式"}
    story_text = "（我合上记事本）你刚才说过“慢慢来”，这 42 份我会慢慢核对。"
    if shortcut == "story":
        source["semantic_packet"]["verbatim"].append("“慢慢来”")

    async def complete(request, timeout_seconds):
        material = extract_director_note(request)
        system = request["messages"][0]["content"]
        assert "physical_scene" not in material["semantic_packet"]
        assert renderer.PHYSICAL_SCENE_WRITING not in system
        assert (renderer.ROLEPLAY_DIALOGUE_FORMAT in system) == (shortcut == "story")
        assert material.get("required_speech") == (["已查到 42 份"] if shortcut == "story" else None)
        assert ("required" in material) == (shortcut != "story")
        if shortcut == "visual":
            return model_response("我看到 42 份资料。\n\n纸张叠在一起。\n\n桌边空着。")
        if shortcut == "story":
            assert system.startswith(renderer.ROLEPLAY_DIALOGUE_FORMAT)
            assert system.endswith(renderer.ROLEPLAY_DIALOGUE_REMINDER)
            return model_response(story_text)
        return model_response("我查到了 42 份。")

    monkeypatch.setattr(renderer, "_complete", complete)
    context = {"interaction_mode": "instant_messaging", "current_scene": {"fields": {"location": {"value": "图书馆"}}}}
    if shortcut == "visual":
        context.update(description_shortcut_contract="画面描写", description_kind="visual")
    elif shortcut == "story":
        context["story_shortcut_contract"] = "推进剧情"
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(source), context, timeout_seconds=8))
    assert report["status"] == "rendered"
    if shortcut == "story":
        assert report["attempts"] == 1
        envelope, _ = renderer.reply_envelope(raw, preserve_text=True)
        assert renderer.render_envelope(json.loads(envelope)) == story_text


def test_roleplay_visual_requires_agent_scene_before_writing(monkeypatch):
    async def unexpected_call(*args):
        pytest.fail("场景缺失时应请 Agent 补全")

    monkeypatch.setattr(renderer, "_complete", unexpected_call)
    context = {"interaction_mode": "virtual_roleplay", "current_scene": {"fields": {}},
               "description_shortcut_contract": "画面描写", "description_kind": "visual"}
    with pytest.raises(ValueError, match="semantic_packet.physical_scene"):
        asyncio.run(renderer.render_semantic_reply(json.dumps(agent_plan()), context, timeout_seconds=8))


def test_roleplay_visual_retry_limits_number_of_paragraphs_without_rewriting(monkeypatch):
    source = agent_plan()
    source["semantic_packet"]["physical_scene"] = {
        "visible": ["窗上有雨滴"], "not_visible": ["用户的脸"],
        "visible_changes": ["玻璃上的雨滴沿已有湿痕向下滑"],
    }
    calls = []
    paragraphs = ["窗台上叠着 42 张纸。", "玻璃上有很多雨滴。", "有一滴沿着水痕慢慢滑下去。"]

    async def complete(request, timeout_seconds):
        calls.append(request)
        if len(calls) == 1:
            assert "grammar" not in request
            return model_response("\n\n".join([*paragraphs, "又另起了一段。"]))
        assert request["grammar"] == renderer._VISUAL_THREE_PARAGRAPHS
        return model_response("\n\n".join(paragraphs))

    monkeypatch.setattr(renderer, "_complete", complete)
    context = {"interaction_mode": "virtual_roleplay", "description_shortcut_contract": "画面描写",
               "description_kind": "visual"}
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(source), context, timeout_seconds=8))
    assert report["attempts"] == 2
    assert [b["parts"][0]["text"] for b in json.loads(raw)["bubbles"]] == [f"（{text}）" for text in paragraphs]



@pytest.mark.parametrize(('intro', 'followup'), [(False, False), (True, False), (True, True), (False, True)])
def test_source_quote_keeps_markdown_atomic_with_optional_normal_messages(monkeypatch, intro, followup):
    from types import SimpleNamespace

    from Backend.chat_modules.assistant_units import build_assistant_units
    from Backend.chat_modules.autonomous_delivery import configure_delivery
    from Backend.chat_modules.autonomous_normal import run_autonomous_turn
    from Backend.chat_modules.autonomous_prompt_skills import run_skill_turn
    from Backend.chat_modules.reply_language_state import (
        SOURCE_QUOTE_FORMAT, decode_content_metadata, encode_language,
    )

    original = "\n## 窗边观察\n\n晨光落在纸鹤上。\n折痕像叶脉。\n\n- **地点**：窗边  \n- 字面示例 `<think>`\n"
    before, after = "我把笔记发给你。", "那只纸鹤还在窗边。"
    segments = ([before] if intro else []) + [original] + ([after] if followup else [])
    plan = agent_plan()
    commentary = {}
    if intro:
        commentary['before'] = before
    if followup:
        commentary['after'] = after
    if commentary:
        plan['source_commentary'] = commentary

    class SourceSearch:
        def register(self, capability):
            pass

        async def read_copy_source(self, url, version, *, lyrics):
            assert lyrics
            return {'status': 'success', 'url': url, 'text': original}

    async def runner(_prompt, _config, tools, **options):
        await tools['load_chat_skill'].callback({'names': ['instant_messaging']})
        source = await tools['read_copy_source'].callback({'url': 'https://example.com/window-song.txt'})
        assert source['text'] == original
        return {'finish_reason': 'completed', 'final_response': json.dumps(plan, ensure_ascii=False)}

    async def complete(*args):
        pytest.fail('已核验原文应绕过 12B')

    monkeypatch.setattr(renderer, '_complete', complete)
    result = asyncio.run(run_skill_turn(
        run_autonomous_turn, messages=[{'role': 'user', 'content': '要完整版的歌词。', 'message_id': 'u1'}],
        character_profile='紫悦', environment='', web_search_tools=SourceSearch(),
        model_config={renderer.RENDERER_CONFIG_KEY: renderer.MODEL}, harness_runner=runner,
    ))
    envelope = result['envelope']
    assert result['reply_renderer']['status'] == 'direct_source'
    assert result['bubble_count'] == len(segments)
    request = SimpleNamespace(_normal_planner_result={})
    configure_delivery(request, result)
    units = build_assistant_units(
        renderer.render_envelope(json.loads(envelope)), text_units=request._autonomous_text_units,
    )
    assert [unit["content"] for unit in units] == segments
    for unit in units:
        is_original = unit["content"] == original
        expected_format = SOURCE_QUOTE_FORMAT if is_original else None
        assert unit.get("content_format") == expected_format
        has_intro = is_original and intro
        assert unit.get("source_quote_has_intro", False) == has_intro
        stored = encode_language(
            unit["content"], None, source_quote=is_original, source_quote_has_intro=has_intro,
        )
        metadata = decode_content_metadata(stored, unit["content"])
        assert metadata.get("content_format") == expected_format
        assert metadata.get("source_quote_has_intro", False) == has_intro


@pytest.mark.parametrize('mixed', [False, True])
def test_writer_uses_deepseek_layout_and_keeps_markdown_in_full_width_only(monkeypatch, mixed):
    from types import SimpleNamespace
    from Backend.chat_modules.autonomous_delivery import configure_delivery
    from Backend.chat_modules.reply_language_state import SOURCE_QUOTE_FORMAT

    plan = agent_plan()
    report = '## 观察笔记\n\n**纸鹤**放在窗边。\n\n- 共 42 只。\n- 都是纸做的。'
    texts = ['先说一下。\n这是新整理的。', report, '我喜欢这份记录。'] if mixed else [report]
    layout = ['bubble', 'long_text', 'bubble'] if mixed else ['long_text']
    plan['reply_layout'] = layout

    async def complete(request, timeout_seconds):
        assert json.dumps(layout) in request['messages'][0]['content']
        assert ('grammar' in request) == mixed
        model_texts = ['**先说一下。**\n这是新整理的。', report, texts[-1]] if mixed else [report]
        return model_response(json.dumps(model_texts, ensure_ascii=False) if mixed else report)

    monkeypatch.setattr(renderer, '_complete', complete)
    raw, trace = asyncio.run(renderer.render_semantic_reply(json.dumps(plan), {}, timeout_seconds=8))
    envelope, count = renderer.reply_envelope(raw, preserve_text=True)
    assert count == len(texts)
    outgoing = SimpleNamespace(_normal_planner_result={})
    configure_delivery(outgoing, {'envelope': envelope, 'reply_renderer': trace})
    assert [unit['content'] for unit in outgoing._autonomous_text_units] == texts
    assert [unit.get('content_format') for unit in outgoing._autonomous_text_units] == [
        SOURCE_QUOTE_FORMAT if kind == 'long_text' else None for kind in layout
    ]
    assert all(not unit.get('immediate') for unit in outgoing._autonomous_text_units)
    assert not outgoing._autonomous_exact_copy


def test_roleplay_deduplicates_required_speech_and_action_and_formats_mixed_body_placements(monkeypatch):
    plan = agent_plan()
    plan["bubbles"][0]["parts"][0]["required"] = ["character steps forward", "character invites user"]
    plan["bubbles"][0]["parts"][1]["required"] = ["character invites user"]
    plan["semantic_packet"]["verbatim"] = []
    plan["semantic_packet"]["physical_scene"] = {
        "body_placements": [
            {"subject": "user", "part": "hand", "relation": "near", "target": "奠基顽石"},
            {"subject": "角色", "part": "前蹄", "relation": "resting_on", "target": "地面"},
        ],
    }

    async def complete(request, _timeout):
        note = extract_director_note(request)
        assert "required" not in note
        assert note["required_speech"] == ["character invites user"]
        assert note["required_action"] == ["character steps forward"]
        assert note["confirmed_body_placements"] == [
            "user's hand is near 奠基顽石",
            "角色的前蹄搭在地面",
        ]
        return model_response("（我向前迈了一步）别碰那块石头，站旁边来。")

    monkeypatch.setattr(renderer, "_complete", complete)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False), {"interaction_mode": "virtual_roleplay"}, timeout_seconds=8,
    ))
    assert report["attempts"] == 1
    assert "别碰那块石头" in raw


def test_stray_semantic_english_reviews_per_bubble_and_falls_back_gracefully(monkeypatch):
    plan = agent_plan()
    plan["semantic_packet"]["intent"] = "character watches user carefully and notes the code"
    plan["semantic_packet"]["verbatim"] = ["AlphaCode"]
    plan["bubbles"][0]["parts"][1]["required"] = ["character acknowledges user seeing the silk carefully"]
    calls = []
    notices = []

    async def complete(request, _timeout):
        calls.append(request)
        if len(calls) == 1:
            assert [m["role"] for m in request["messages"]] == ["system", "user", "assistant", "user"]
            return model_response("Jason，但 Seeing 你这么认真，我记下了 AlphaCode。")
        review_payload = json.loads(request["messages"][1]["content"])
        assert review_payload["flagged_tokens"] == ["Seeing"]
        assert review_payload["interaction_mode"] == "instant_messaging"
        return model_response(json.dumps({
            "verdict": "rewrite",
            "rewritten_text": "Jason，见你这么认真，我记下了 AlphaCode。",
        }, ensure_ascii=False))

    async def write(stage, data):
        if stage == "GEMMA_RENDER_NOTICE":
            notices.append(data)

    monkeypatch.setattr(renderer, "_complete", complete)
    monkeypatch.setattr(renderer, "write", write)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {
            "interaction_mode": "instant_messaging",
            "character_profile": "名称：珍奇",
            "user_profile": {"display_name": "Jason"},
            "recent_raw_messages": [
                {"role": "user", "content": "这块布料真好。"},
                {"role": "assistant", "content": "嗯，光泽很柔和。"},
            ],
            "current_user_batch": [{"role": "user", "content": "我想亲自试试，编号是 AlphaCode。"}],
        },
        timeout_seconds=8,
    ))
    assert report["attempts"] == 1
    assert len(calls) == 2
    assert "Seeing" not in raw and "Jason" in raw and "AlphaCode" in raw
    assert notices == [{
        "kind": "gemma_render_notice",
        "reason": "foreign_token_bubble_rewritten",
        "model": renderer.MODEL,
        "attempt": 1,
        "bubble_index": 1,
        "words": ["Seeing"],
    }]

    # Clean Chinese reply takes only 1 call (0 reviewer calls, 0 extra latency).
    clean_calls = []

    async def complete_clean(request, _timeout):
        clean_calls.append(request)
        return model_response("Jason，见你这么认真，我记下了 AlphaCode。")

    monkeypatch.setattr(renderer, "_complete", complete_clean)
    clean_raw, clean_report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {
            "interaction_mode": "instant_messaging",
            "character_profile": "名称：珍奇",
            "user_profile": {"display_name": "Jason"},
            "current_user_batch": [{"role": "user", "content": "编号是 AlphaCode。"}],
        },
        timeout_seconds=8,
    ))
    assert clean_report["attempts"] == 1
    assert len(clean_calls) == 1
    assert "AlphaCode" in clean_raw

    # Invalid/stubborn reviewer output falls back gracefully without crashing.
    stubborn_notices = []
    stubborn_calls = []

    async def complete_stubborn(request, _timeout):
        stubborn_calls.append(request)
        if len(stubborn_calls) == 1:
            return model_response("Jason，但 Seeing 你这么认真，我记下了 AlphaCode。")
        return model_response("not valid json")

    async def write_stubborn(stage, data):
        if stage == "GEMMA_RENDER_NOTICE":
            stubborn_notices.append(data)

    monkeypatch.setattr(renderer, "_complete", complete_stubborn)
    monkeypatch.setattr(renderer, "write", write_stubborn)
    stubborn_raw, stubborn_report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {
            "interaction_mode": "instant_messaging",
            "character_profile": "名称：珍奇",
            "user_profile": {"display_name": "Jason"},
            "current_user_batch": [{"role": "user", "content": "编号是 AlphaCode。"}],
        },
        timeout_seconds=8,
    ))
    assert stubborn_report["attempts"] == 1
    assert len(stubborn_calls) == 2
    assert "Seeing" in stubborn_raw
    assert stubborn_notices == [{
        "kind": "gemma_render_notice",
        "reason": "foreign_token_review_fallback",
        "model": renderer.MODEL,
        "attempt": 1,
        "bubble_index": 1,
        "words": ["Seeing"],
    }]


def test_per_bubble_foreign_review_rewrites_only_vietnamese_glitch_bubble_in_3_bubble_reply(monkeypatch):
    plan = agent_plan()
    plan["semantic_packet"]["verbatim"] = []
    b1 = "（我踮着蹄尖走到旧书桌旁）你猜我刚才发现了什么？"
    b2_bad = "然后我 cứ 轻轻拉开那个旧抽屉，里面居然躺着一颗亮晶晶的弹珠！"
    b2_good = "然后我就轻轻拉开那个旧抽屉，里面居然躺着一颗亮晶晶的弹珠！"
    b3 = "（我兴奋地晃了晃尾巴）我们快拿去窗边照照看！"
    calls = []
    notices = []

    async def complete(request, _timeout):
        calls.append(request)
        if len(calls) == 1:
            return model_response("\n\n".join([b1, b2_bad, b3]))
        payload = json.loads(request["messages"][1]["content"])
        assert payload["bubble_text"] == b2_bad
        assert payload["flagged_tokens"] == ["cứ"]
        assert payload["interaction_mode"] == "virtual_roleplay"
        assert request["temperature"] == 0.15
        assert request["max_tokens"] == 320
        assert request["chat_template_kwargs"] == {"enable_thinking": False}
        return model_response(json.dumps({"verdict": "rewrite", "rewritten_text": b2_good}, ensure_ascii=False))

    async def write(stage, data):
        if stage == "GEMMA_RENDER_NOTICE":
            notices.append(data)

    monkeypatch.setattr(renderer, "_complete", complete)
    monkeypatch.setattr(renderer, "write", write)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {
            "interaction_mode": "virtual_roleplay",
            "character_profile": "名称：碧琪",
            "current_user_batch": [{"role": "user", "content": "你找到什么啦？"}],
        },
        timeout_seconds=8,
    ))
    assert report["attempts"] == 1
    assert len(calls) == 2  # 1 render + 1 reviewer call ONLY for bubble 2
    texts = [b["parts"][0]["text"] for b in json.loads(raw)["bubbles"]]
    assert texts == [b1, b2_good, b3]
    assert notices == [{
        "kind": "gemma_render_notice",
        "reason": "foreign_token_bubble_rewritten",
        "model": renderer.MODEL,
        "attempt": 1,
        "bubble_index": 2,
        "words": ["cứ"],
    }]


@pytest.mark.parametrize(("bad_bubble", "expected_flagged", "good_bubble"), [
    (
        "（我轻轻踮起脚尖）我们快点出发吧，别吵醒지正在睡觉的 Jason。",
        ["지"],
        "（我轻轻踮起脚尖）我们快点出发吧，别吵醒正在睡觉的 Jason。",
    ),
    (
        "（我给了玉琪派一个眼神 cue）这套颜色跟你的鬃毛特别 match！",
        ["cue", "match"],
        "（我给了玉琪派一个眼神示意）这套颜色跟你的鬃毛特别搭！",
    ),
])
def test_per_bubble_foreign_review_rewrites_korean_and_stray_english_glitches(
        monkeypatch, bad_bubble, expected_flagged, good_bubble):
    plan = agent_plan()
    plan["semantic_packet"]["verbatim"] = []
    calls = []
    notices = []

    async def complete(request, _timeout):
        calls.append(request)
        if len(calls) == 1:
            return model_response(bad_bubble)
        payload = json.loads(request["messages"][1]["content"])
        assert payload["flagged_tokens"] == expected_flagged
        return model_response(json.dumps({"verdict": "rewrite", "rewritten_text": good_bubble}, ensure_ascii=False))

    async def write(stage, data):
        if stage == "GEMMA_RENDER_NOTICE":
            notices.append(data)

    monkeypatch.setattr(renderer, "_complete", complete)
    monkeypatch.setattr(renderer, "write", write)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {
            "interaction_mode": "virtual_roleplay",
            "character_profile": "名称：碧琪",
            "user_profile": {"display_name": "Jason"},
            "current_user_batch": [{"role": "user", "content": "准备好了吗？"}],
        },
        timeout_seconds=8,
    ))
    assert report["attempts"] == 1
    assert len(calls) == 2
    assert [b["parts"][0]["text"] for b in json.loads(raw)["bubbles"]] == [good_bubble]
    assert notices[0]["reason"] == "foreign_token_bubble_rewritten"
    assert notices[0]["words"] == expected_flagged


def test_per_bubble_foreign_review_passes_proper_nouns_unchanged(monkeypatch):
    plan = agent_plan()
    plan["semantic_packet"]["verbatim"] = []
    bubble = "我一般用 iPhone 听歌，周末偶尔在 Steam 上玩会儿小游戏。"
    calls = []
    notices = []

    async def complete(request, _timeout):
        calls.append(request)
        if len(calls) == 1:
            return model_response(bubble)
        payload = json.loads(request["messages"][1]["content"])
        assert payload["flagged_tokens"] == ["iPhone", "Steam"]
        assert payload["recent_user_messages"] == ["你平时用什么听歌和玩游戏呀？"]
        return model_response(json.dumps({"verdict": "pass", "rewritten_text": ""}, ensure_ascii=False))

    async def write(stage, data):
        if stage == "GEMMA_RENDER_NOTICE":
            notices.append(data)

    monkeypatch.setattr(renderer, "_complete", complete)
    monkeypatch.setattr(renderer, "write", write)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {
            "interaction_mode": "instant_messaging",
            "character_profile": "名称：云宝",
            "current_user_batch": [{"role": "user", "content": "你平时用什么听歌和玩游戏呀？"}],
        },
        timeout_seconds=8,
    ))
    assert report["attempts"] == 1
    assert len(calls) == 2
    assert [b["parts"][0]["text"] for b in json.loads(raw)["bubbles"]] == [bubble]
    assert notices == [{
        "kind": "gemma_render_notice",
        "reason": "foreign_token_review_pass",
        "model": renderer.MODEL,
        "attempt": 1,
        "bubble_index": 1,
        "words": ["iPhone", "Steam"],
    }]


def test_per_bubble_foreign_review_passes_user_requested_foreign_phrase_unchanged(monkeypatch):
    plan = agent_plan()
    plan["semantic_packet"]["verbatim"] = []
    bubble = "哈哈简单！用法语说你好就是 Bonjour，念起来是不是特别轻快？"
    calls = []
    notices = []

    async def complete(request, _timeout):
        calls.append(request)
        if len(calls) == 1:
            return model_response(bubble)
        payload = json.loads(request["messages"][1]["content"])
        assert payload["flagged_tokens"] == ["Bonjour"]
        assert payload["recent_user_messages"] == ["教我用法语说你好"]
        return model_response(json.dumps({"verdict": "pass", "rewritten_text": ""}, ensure_ascii=False))

    async def write(stage, data):
        if stage == "GEMMA_RENDER_NOTICE":
            notices.append(data)

    monkeypatch.setattr(renderer, "_complete", complete)
    monkeypatch.setattr(renderer, "write", write)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {
            "interaction_mode": "instant_messaging",
            "character_profile": "名称：碧琪",
            "current_user_batch": [{"role": "user", "content": "教我用法语说你好"}],
        },
        timeout_seconds=8,
    ))
    assert report["attempts"] == 1
    assert len(calls) == 2
    assert [b["parts"][0]["text"] for b in json.loads(raw)["bubbles"]] == [bubble]
    assert notices == [{
        "kind": "gemma_render_notice",
        "reason": "foreign_token_review_pass",
        "model": renderer.MODEL,
        "attempt": 1,
        "bubble_index": 1,
        "words": ["Bonjour"],
    }]


def test_per_bubble_foreign_review_skips_clean_chinese_reply_with_zero_reviewer_calls(monkeypatch):
    plan = agent_plan()
    plan["semantic_packet"]["verbatim"] = []
    bubble = "（我欢快地蹦了两下）今天下午我们一起烤蓝莓司康吧！"
    calls = []
    notices = []

    async def complete(request, _timeout):
        calls.append(request)
        return model_response(bubble)

    async def write(stage, data):
        if stage == "GEMMA_RENDER_NOTICE":
            notices.append(data)

    monkeypatch.setattr(renderer, "_complete", complete)
    monkeypatch.setattr(renderer, "write", write)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {
            "interaction_mode": "virtual_roleplay",
            "character_profile": "名称：碧琪",
            "current_user_batch": [{"role": "user", "content": "下午做点什么好呢？"}],
        },
        timeout_seconds=8,
    ))
    assert report["attempts"] == 1
    assert len(calls) == 1
    assert notices == []
    assert [b["parts"][0]["text"] for b in json.loads(raw)["bubbles"]] == [bubble]


def test_per_bubble_foreign_review_rejects_im_rewrite_with_action_brackets_and_falls_back(monkeypatch):
    plan = agent_plan()
    plan["semantic_packet"]["verbatim"] = []
    orig_bubble = "我刚想起来 cue 你一下，明天别忘了带伞。"
    calls = []
    notices = []

    async def complete(request, _timeout):
        calls.append(request)
        if len(calls) == 1:
            return model_response(orig_bubble)
        return model_response(json.dumps({
            "verdict": "rewrite",
            "rewritten_text": "(微笑)我刚想起来提醒你一下，明天别忘了带伞。",
        }, ensure_ascii=False))

    async def write(stage, data):
        if stage == "GEMMA_RENDER_NOTICE":
            notices.append(data)

    monkeypatch.setattr(renderer, "_complete", complete)
    monkeypatch.setattr(renderer, "write", write)
    raw, report = asyncio.run(renderer.render_semantic_reply(
        json.dumps(plan, ensure_ascii=False),
        {
            "interaction_mode": "instant_messaging",
            "character_profile": "名称：紫悦",
            "current_user_batch": [{"role": "user", "content": "明天天气怎么样？"}],
        },
        timeout_seconds=8,
    ))
    assert report["attempts"] == 1
    assert len(calls) == 2
    assert [b["parts"][0]["text"] for b in json.loads(raw)["bubbles"]] == [orig_bubble]
    assert notices == [{
        "kind": "gemma_render_notice",
        "reason": "foreign_token_review_fallback",
        "model": renderer.MODEL,
        "attempt": 1,
        "bubble_index": 1,
        "words": ["cue"],
    }]


def test_semantic_language_cue_selects_single_direction_for_zh_and_en():
    from Backend.chat_modules.AgentPlanPrompts import semantic_language_cue

    en_cue = semantic_language_cue([{"role": "user", "content": "Hey AJ, wanna grab some cider after harvest?"}])
    assert "目标回复语言为 English" in en_cue and "中性的中文客观短语" in en_cue

    zh_cue = semantic_language_cue([{"role": "user", "content": "等你做完今天农场的活再去镇上吧"}])
    assert "目标回复语言非 English" in zh_cue and "甜苹果园" in zh_cue and "Ponyville" in zh_cue


def test_roleplay_backfills_physical_scene_from_current_scene_when_agent_omits_it(monkeypatch):
    source = agent_plan()
    source["semantic_packet"]["verbatim"] = []
    source["semantic_packet"].pop("physical_scene", None)
    scene = {
        "revision": 3,
        "fields": {
            "interaction_mode": {"value": "virtual_roleplay", "source_message_ids": ["m1"]},
            "location": {"value": "派家房子后面的小洗漱间（浴室）", "source_message_ids": ["m1"]},
            "surroundings": {"value": "小浴室被热气和木头清香填满，木浴缸里水温刚好。", "source_message_ids": ["m1"]},
            "character_position": {"value": "玉琪派背对用户被压在浴缸边缘，坐在木浴缸的温水中。", "source_message_ids": ["m1"]},
            "user_position": {"value": "用户用身体压在玉琪派背上，将她压在浴缸边缘。", "source_message_ids": ["m1"]},
            "contact": {"value": "用户的身体压着玉琪派的背部。", "source_message_ids": ["m1"]},
            "scene_time": {"value": "夜晚，洗漱时间", "source_message_ids": ["m1"]},
        },
    }

    async def complete(request, timeout_seconds):
        material = extract_director_note(request)
        wire = json.dumps(request["messages"], ensure_ascii=False)
        system = request["messages"][0]["content"]
        assert material["semantic_packet"]["physical_scene"] == {
            "location": "派家房子后面的小洗漱间（浴室）",
            "surroundings": "小浴室被热气和木头清香填满，木浴缸里水温刚好。",
            "character_position": "玉琪派背对用户被压在浴缸边缘，坐在木浴缸的温水中。",
            "user_position": "用户用身体压在玉琪派背上，将她压在浴缸边缘。",
            "contact": "用户的身体压着玉琪派的背部。",
        }
        assert "current_scene" not in material
        assert "source_message_ids" not in wire
        assert renderer.PHYSICAL_SCENE_WRITING in system
        return model_response("（我扶住浴缸边缘稳住身体）吓了我一跳，水都晃起来了。")

    monkeypatch.setattr(renderer, "_complete", complete)
    context = {"interaction_mode": "virtual_roleplay", "current_scene": scene}
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(source, ensure_ascii=False), context, timeout_seconds=8))
    assert report["status"] == "rendered"
    assert "浴缸边缘" in raw


def test_scene_random_event_uses_physical_scene_even_if_mode_inherited_instant(monkeypatch):
    source = agent_plan()
    source["semantic_packet"]["verbatim"] = []
    source["semantic_packet"].pop("physical_scene", None)
    scene = {
        "fields": {
            "interaction_mode": {"value": "instant_messaging", "source_message_ids": ["m1"]},
            "location": {"value": "派家房子后面的小洗漱间（浴室）", "source_message_ids": ["m1"]},
            "surroundings": {"value": "木浴缸里水温刚好，水面泛起轻微涟漪。", "source_message_ids": ["m1"]},
            "character_position": {"value": "玉琪派背对用户被压在浴缸边缘，坐在木浴缸的温水中。", "source_message_ids": ["m1"]},
            "user_position": {"value": "用户用身体压在玉琪派背上。", "source_message_ids": ["m1"]},
            "contact": {"value": "用户的身体压着玉琪派的背部。", "source_message_ids": ["m1"]},
        },
    }
    event_text = "浴缸边缘的瓷砖被水汽润得有些滑，玉琪派抵着浴缸的膝盖轻轻打了个滑，不得不重新稳住重心。"

    async def complete(request, timeout_seconds):
        material = extract_director_note(request)
        system = request["messages"][0]["content"]
        physical_scene = material["semantic_packet"]["physical_scene"]
        assert physical_scene["location"] == "派家房子后面的小洗漱间（浴室）"
        assert "坐在木浴缸的温水中" in physical_scene["character_position"]
        assert renderer.PHYSICAL_SCENE_WRITING in system
        assert renderer.ROLEPLAY_WRITING in system
        assert renderer.INSTANT_WRITING not in system
        assert "只承接归属明确的角色或环境变化" in system
        assert "不要把提议写成用户已经答应或配合" in system
        return model_response("（我前蹄按在浴缸边缘稳住重心）浴缸边缘有点滑，我的膝盖刚才打了个滑。")

    monkeypatch.setattr(renderer, "_complete", complete)
    context = {
        "interaction_mode": "instant_messaging",
        "current_scene": scene,
        "reply_constraints": {"system_instruction": {"kind": "random_event", "content": event_text}},
    }
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(source, ensure_ascii=False), context, timeout_seconds=8))
    assert report["status"] == "rendered"
    assert "浴缸边缘" in raw


def test_instant_random_event_without_active_scene_stays_instant(monkeypatch):
    source = agent_plan()

    async def complete(request, timeout_seconds):
        material = extract_director_note(request)
        system = request["messages"][0]["content"]
        assert "physical_scene" not in material["semantic_packet"]
        assert renderer.PHYSICAL_SCENE_WRITING not in system
        assert renderer.INSTANT_WRITING in system
        assert "角色可以表达自己的反应或提出下一步，把回应留给用户" in system
        return model_response("刚把 42 份资料收拾好，外面就起风了。")

    monkeypatch.setattr(renderer, "_complete", complete)
    context = {
        "interaction_mode": "instant_messaging",
        "current_scene": {"fields": {"location": {"value": "图书馆"}}},
        "reply_constraints": {"system_instruction": {"kind": "random_event", "content": "窗外突然刮起一阵大风。"}},
    }
    raw, report = asyncio.run(renderer.render_semantic_reply(json.dumps(source, ensure_ascii=False), context, timeout_seconds=8))
    assert report["status"] == "rendered"


def test_prompt_contracts_anchor_physical_scene_and_prevent_conflicting_surfaces():
    from Backend.chat_modules import AgentPlanPrompts, WriterPrompts

    assert "容器或位置与整体姿势" in AgentPlanPrompts.PLAN_CONTRACT
    assert "空间锚点词" in AgentPlanPrompts.PLAN_CONTRACT
    assert "不得说出与当前所在位置或姿态冲突的地板、地面或站姿" in WriterPrompts.PHYSICAL_SCENE_WRITING
