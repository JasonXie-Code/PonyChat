"""Regression tests for character initiative, story agency, group anti-stall, stale relationship_page de-poisoning, and 3-person scene slot protection."""
from __future__ import annotations

import json
from types import SimpleNamespace

from Backend.chat_modules import (
    AgentPlanPrompts,
    AgentPrompts,
    WriterPrompts,
    autonomous_normal,
    autonomous_prompt_skills,
    autonomous_service,
    post_reply_state_worker as worker,
)
from Backend.chat_modules.normal_nonstream import _story_progression_shortcut_guidance


def _dummy_prompt_skills():
    return autonomous_prompt_skills.PromptSkills(
        profile="名称：碧琪\n种族：陆马\n简介：热情活泼的派对小马。",
        preferences="",
        business=SimpleNamespace(guidance=""),
        normal_module=autonomous_normal,
        home_profile="名称：碧琪\n种族：陆马\n简介：热情活泼的派对小马。",
    )


def test_character_initiative_and_trait_protection_across_planner_and_writer():
    direction = AgentPrompts.CHARACTER_DIRECTION_RULE
    assert "不事先征询许可就自主采取行动" in direction
    assert "forbidden.semantic" in direction and "writing_preferences" in direction

    vrp = AgentPrompts.virtual_roleplay
    assert "无需事事事先请示许可" in vrp
    assert "不代写用户的台词、决定或配合" in vrp
    assert "拒绝、不适或底线" in vrp

    rel = AgentPrompts.relationship
    assert "反复请示" in rel
    assert "遇明确拒绝、不适或停止即停" in rel

    intimacy = AgentPrompts.intimacy_expression
    assert "保持姿势不动/等你指令/想让我挪开随时告诉我" in intimacy
    assert "自然离开" in intimacy

    plan = AgentPlanPrompts.PLAN_CONTRACT_CORE
    assert "角色主动权、剧情推进与核心特质保护" in plan
    assert "不事先征询许可就自主采取行动" in plan
    assert "核心性格特质" in plan and "forbidden.semantic" in plan

    assert "反复请示" in WriterPrompts.ROLEPLAY_WRITING
    assert "保持不动/等你指令" in WriterPrompts.ROLEPLAY_WRITING


def test_story_progression_mandates_shy_character_agency_and_bans_passive_freeze():
    dynamic_story = AgentPrompts.AUTONOMOUS_SHORTCUTS_TEXT["dynamic_story"]
    shortcut_guidance = _story_progression_shortcut_guidance()
    story_writer = WriterPrompts.STORY_PROGRESSION_WRITING
    plan_core = AgentPlanPrompts.PLAN_CONTRACT_CORE

    for text in (dynamic_story, shortcut_guidance, story_writer, plan_core):
        assert "害羞" in text
        assert "等待你的指令" in text
        assert "保持姿势不动" in text
        assert "你也想玩吗" in text

    for text in (dynamic_story, shortcut_guidance):
        assert "推进失败" in text
        assert "无论陈述句还是问句" in text


def test_prop_origin_anti_retcon_observable_details_and_post_arc_momentum():
    plan_core = AgentPlanPrompts.PLAN_CONTRACT_CORE
    assert "禁止编造来历" in plan_core
    assert "从一开始就专门为你准备的" in plan_core
    assert "描写可见外观细节" in plan_core
    assert "omit unconfirmed details about the item's appearance" in plan_core
    assert "如果可以的话，我先来开始吧" in plan_core

    group_rules = AgentPlanPrompts.PLAN_GROUP_CHAT_RULES
    assert "防重复邀请" in group_rules
    assert "user_position 已经在床边坐着" in group_rules
    assert "微弧线收束后必须换拍推进" in group_rules
    assert "提议即起手" in group_rules

    assert "特别/特意为你准备的" in WriterPrompts.RENDER_CONTRACT
    assert "从一开始就是给你的" in WriterPrompts.RENDER_CONTRACT
    assert "细腻可观察的外观与触感细节" in WriterPrompts.ROLEPLAY_WRITING
    assert "如果可以的话我先开始吧" in WriterPrompts.GROUP_CHAT_WRITING


def test_group_chat_anti_stall_forward_momentum_and_recency_priority():
    rules = AgentPlanPrompts.PLAN_GROUP_CHAT_RULES
    assert "反循环" in rules
    assert "2–3" in rules
    assert "实质推进" in rules
    assert "离开现场" in rules
    assert "群聊近因优先" in rules
    assert "required" in rules and "optional" in rules

    assert "2–3 轮" in AgentPrompts.SPEAKER_SELECTION_TEXT["agent_speaker_context_1"]
    assert "起身离开" in AgentPrompts.SPEAKER_SELECTION_TEXT["agent_speaker_context_1"]
    assert "2–3 轮" in WriterPrompts.GROUP_CHAT_WRITING
    assert "紧邻上一轮另一位角色" in WriterPrompts.GROUP_CHAT_WRITING
    assert "自主决定起身离开" in WriterPrompts.GROUP_CHAT_WRITING

    session = _dummy_prompt_skills()
    session.interaction_mode = "virtual_roleplay"

    # Non-group turn does not inject group-chat rules.
    solo_guidance = session._semantic_turn_guidance({
        "environment": "普通私聊场景",
        "recent_raw_messages": [
            {"role": "user", "content": "你好"},
            {"role": "assistant", "speaker_character_id": "pinkie", "speaker_name": "碧琪", "content": "嗨！"},
        ],
        "current_user_batch": [{"role": "user", "content": "晚上吃什么"}],
    })
    assert AgentPlanPrompts.PLAN_GROUP_CHAT_RULES not in solo_guidance

    # Group turn via environment header injects PLAN_GROUP_CHAT_RULES.
    group_guidance_env = session._semantic_turn_guidance({
        "environment": "【当前临时群聊】\n当前窗口属于「碧琪」(pinkie)；本轮只由「玉琪派」(marble) 发言。",
        "recent_raw_messages": [{"role": "user", "content": "@玉琪派"}],
        "current_user_batch": [{"role": "user", "content": "@玉琪派"}],
    })
    assert AgentPlanPrompts.PLAN_GROUP_CHAT_RULES in group_guidance_env

    # Group turn via 2+ speakers in recent_raw_messages injects PLAN_GROUP_CHAT_RULES.
    group_guidance_hist = session._semantic_turn_guidance({
        "environment": "",
        "recent_raw_messages": [
            {"role": "assistant", "speaker_character_id": "pinkie", "speaker_name": "碧琪", "content": "妹妹别害羞呀！"},
            {"role": "assistant", "speaker_character_id": "marble", "speaker_name": "玉琪派", "content": "嗯……"},
        ],
        "current_user_batch": [{"role": "user", "content": "@碧琪"}],
    })
    assert AgentPlanPrompts.PLAN_GROUP_CHAT_RULES in group_guidance_hist


def test_stale_relationship_page_depoisoning_flags_and_prompt_rules():
    assert "relationship_page" in AgentPrompts.HISTORY_CONTEXT_RULE
    assert "relationship_page" in AgentPrompts.relationship
    assert "过时 relationship_page 降权" in AgentPlanPrompts.PLAN_CONTRACT_CORE

    raw_with_page = {
        "relationship_stage": "familiar",
        "relationship_page": {
            "overview": "之前抱着坐床边",
            "mood": "安静陪伴",
            "suggestions": ["先问她想怎样", "别惊着妹妹"],
        },
    }
    annotated = autonomous_service._annotate_relationship_context(raw_with_page)
    assert annotated is not raw_with_page
    assert annotated["relationship_page_is_delayed_background"] is True
    assert annotated["recent_messages_and_scene_override_relationship_page"] is True
    assert "relationship_page_is_delayed_background" not in raw_with_page

    raw_plain = {"relationship_stage": "familiar"}
    assert autonomous_service._annotate_relationship_context(raw_plain) is raw_plain

    session = _dummy_prompt_skills()
    with_page_guidance = session._semantic_turn_guidance({
        "relationship_context": raw_with_page,
        "recent_raw_messages": [],
        "current_user_batch": [{"role": "user", "content": "@碧琪"}],
    })
    assert AgentPlanPrompts.PLAN_STALE_RELATIONSHIP_PAGE_RULE in with_page_guidance

    without_page_guidance = session._semantic_turn_guidance({
        "relationship_context": raw_plain,
        "recent_raw_messages": [],
        "current_user_batch": [{"role": "user", "content": "你好"}],
    })
    assert AgentPlanPrompts.PLAN_STALE_RELATIONSHIP_PAGE_RULE not in without_page_guidance


def _validate_scene_patch_for_group(scene_patch_changes, *, user_msg="@玉琪派", messages=None):
    snapshot = {
        "revision": 3,
        "fields": {
            "location": {"value": "糖块屋 · 碧琪的卧室 · 床边", "source_message_ids": ["m0"]},
            "scene_time": {"value": "晚上", "source_message_ids": ["m0"]},
            "user_position": {"value": "Jason坐在床边，靠在床头看着碧琪和玉琪派", "source_message_ids": ["m0"]},
            "character_position": {"value": "碧琪：坐在玉琪派身旁；玉琪派：靠在床边枕头上", "source_message_ids": ["m0"]},
            "contact": {"value": "碧琪轻拉着玉琪派的前蹄", "source_message_ids": ["m0"]},
            "surroundings": {"value": "暖色台灯和两杯温水", "source_message_ids": ["m0"]},
        },
    }
    msg_rows = messages if messages is not None else [
        {"role": "assistant", "message_id": "a1", "speaker_character_id": "pinkie", "speaker_name": "碧琪",
         "content": "走吧妹妹，咱们下楼拿点刚出炉的小饼干！"},
        {"role": "user", "message_id": "u2", "content": user_msg},
    ]
    payload = {
        "messages": msg_rows,
        "profile": "名称：玉琪派\n种族：陆马\n简介：安静害羞。",
        "reply_ids": ["a2"],
        "evidence": {"m0": "fp0", "a1": "fp1", "u2": "fp2", "a2": "fp3"},
        "interaction_mode": "virtual_roleplay",
        "scene_character_id": "pinkie",
        "required_memory_ids": [],
        "request_flags": {
            "_normal_speaker_character_id": "marble",
            "_normal_speaker_character_name": "玉琪派",
            "_normal_speaker_is_guest": True,
        },
    }
    replies = [{"message_id": "a2", "role": "assistant", "content": "（我轻轻点点头，把杯子放下起身）嗯，我去拿。"}]
    data = {
        "scene_patch": {"reset": False, "changes": scene_patch_changes},
        "memories": [],
        "followup_decision": {"enabled": False, "reason": "本轮已自然回复。"},
    }
    business = SimpleNamespace(
        request=SimpleNamespace(username="jason", character_id="pinkie", conversation_id="c1"),
        history=msg_rows,
        text=user_msg,
        settings=SimpleNamespace(enabled=False),
        shortcut=SimpleNamespace(description=False),
        lifecycle=False,
        schedules=[],
        followup_decision=None,
    )
    store = SimpleNamespace(stage=lambda **kwargs: None)
    return worker.validate_result(data, payload, replies, store, business, snapshot)


def test_post_reply_state_prompts_and_guard_protect_user_position_in_3_person_group():
    assert "user_position只记录用户本人" in AgentPrompts.POST_REPLY_STATE_PROMPT
    assert "碧琪：……；玉琪派：……" in AgentPrompts.POST_REPLY_STATE_PROMPT
    assert "user_position只记录用户本人" in AgentPrompts.continuity

    # 1. Accidental nulling of user_position during a group @mention turn is stripped.
    patch_null = _validate_scene_patch_for_group({
        "user_position": {"value": None, "source_message_ids": ["u2"]},
        "character_position": {
            "value": "碧琪：坐在床边；玉琪派：放下杯子起身准备下楼",
            "source_message_ids": ["a2"],
        },
    })
    assert "user_position" not in patch_null["changes"]
    assert "玉琪派" in patch_null["changes"]["character_position"]["value"]

    # 2. Overwriting user_position with a character's posture is stripped.
    patch_char_overwrite = _validate_scene_patch_for_group({
        "user_position": {"value": "碧琪：正笑着坐在玉琪派旁边", "source_message_ids": ["a1"]},
        "character_position": {
            "value": "碧琪：坐在床边；玉琪派：起身准备下楼",
            "source_message_ids": ["a2"],
        },
    })
    assert "user_position" not in patch_char_overwrite["changes"]

    patch_guest_overwrite = _validate_scene_patch_for_group({
        "user_position": {"value": "玉琪派：放下杯子站了起来", "source_message_ids": ["a2"]},
    })
    assert "user_position" not in patch_guest_overwrite["changes"]

    # 3. Explicit user departure still allows user_position to be cleared to null.
    patch_depart = _validate_scene_patch_for_group(
        {"user_position": {"value": None, "source_message_ids": ["u2"]}},
        user_msg="你们聊，我先离开卧室下楼倒杯水。",
    )
    assert "user_position" in patch_depart["changes"]
    assert patch_depart["changes"]["user_position"]["value"] is None

    # 4. Genuine user posture update is preserved.
    patch_user_move = _validate_scene_patch_for_group(
        {"user_position": {"value": "Jason站起身走到窗边看着外面", "source_message_ids": ["u2"]}},
        user_msg="我站起身走到窗边透透气，@玉琪派 你们继续。",
    )
    assert patch_user_move["changes"]["user_position"]["value"] == "Jason站起身走到窗边看着外面"
