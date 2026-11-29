#!/usr/bin/env python3
"""12B 直答 + escalate_to_deepseek 工具路由 vs 现行 DeepSeek→12B 双模型 A/B 实验脚本。

实验目的：
实测用户提出的架构设想——“让本地 Gemma 4 12B 直接回答简单的日常内容，把 DeepSeek 当成一个
按需调用的工具（`escalate_to_deepseek`）”——并与现行 DeepSeek→12B 双模型链路对比：

1. **Part 1：12B Tool-Calling 路由准确率基准（16 个无歧义用例：8 直答 + 8 必须升级，另含 1 个 S05 边界观察用例）**
   - 给本地 Gemma 4 12B（`--jinja`、`enable_thinking: false`、`min_p: 0.05`、无 `repeat_penalty`）
     提供精简角色系统提示词 + 清洗后的真实官方角色档案 + 单个 OpenAI 格式工具 `escalate_to_deepseek`。
   - 记录完整原始响应结构（`tool_calls`、`content`、`finish_reason`、`gemma_perf`、`elapsed_ms`），
     并检测 llama.cpp `--jinja` 是否稳定吐出结构化 `message.tool_calls` 还是泄漏到纯文本正文。

2. **Part 2：12B 直答 vs 双模型（DeepSeek → 12B）质量与延迟 A/B（9 个核心真实档案场景 / 共 13 轮）**
   - 覆盖 `S01`、`S02`、`S03`、`S04`、`S05`、`S06`、`S07`（3 轮）、`S09`、`S10`（3 轮），共 13 轮。
   - **Arm Direct（12B 直答）**：直接调用本地 Gemma 4 12B，使用精简角色提示词 + 清洗后真实档案 + 对话历史，
     无 DeepSeek 调用、无 `<director_note>`。
   - **Arm Dual（DeepSeek → 12B）**：通过现行生产 `run_skill_turn(run_autonomous_turn, ...)`（严格 `memory_store=None`
     内存隔离，绝不写库）实时运行，或通过 `--dual-baseline <results.json>` 载入既有同配置双模型基线对比。
   - 双臂均用 `evaluate_sample()` 统一评估硬门禁、复核项与 `P01/P03/P04/P05/P06/P07/P08/P10/P11/P13` 明细，
     并在 `report.md` 中并排展示全部 13 轮逐字回复、`elapsed_ms` 与 `gemma_perf`。

安全约束：
- 对 `Backend/database/ponychat.db` 严格只读（`?mode=ro`，经 `load_real_character_profiles()` 读取官方档案）。
- 全程绝不写入数据库、绝不修改 `Backend/` 或 `Android-App/`。
- `--offline-check` 模式完全离线，不发起任何网络或本地模型端口请求。
"""
from __future__ import annotations

import argparse
import asyncio
from copy import deepcopy
from dataclasses import dataclass
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import statistics
import sys
import time
from typing import Any

import httpx

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from Backend.chat_modules.semantic_reply_renderer import (  # noqa: E402
    DEFAULT_MIN_P,
    DEFAULT_REPEAT_PENALTY,
    ENDPOINT as DEFAULT_GEMMA_ENDPOINT,
    MODEL as DEFAULT_GEMMA_MODEL,
    _sanitize_profile_for_expression,
)
from scripts.run_personality_ab_eval import (  # noqa: E402
    DEFAULT_OUTPUT_ROOT,
    SCENARIO_MAP,
    ScenarioSpec,
    _extract_gemma_perf,
    _parse_optional_float,
    _run_single_live_turn,
    _summarize_gemma_perf,
    evaluate_sample,
    load_live_model_config,
    load_real_character_profiles,
    redact_secrets,
    resolve_character_profile,
)

# ---------------------------------------------------------------------------
# 1. 常量与 escalate_to_deepseek 工具定义
# ---------------------------------------------------------------------------

ESCALATE_TOOL_NAME = "escalate_to_deepseek"

ESCALATE_NEED_TYPES: tuple[str, ...] = (
    "web_search",
    "mlp_wiki",
    "math_calculation",
    "memory_lookup",
    "schedule_reminder",
    "media_or_image",
    "complex_emotion_or_relationship",
)

ESCALATE_TOOL_SCHEMA: dict[str, Any] = {
    "type": "function",
    "function": {
        "name": ESCALATE_TOOL_NAME,
        "description": (
            "仅当当前轮确实需要你自身无法从可见对话历史中核实/完成的外部能力时调用，"
            "把本轮转交给后台 DeepSeek 处理。适用范围：联网搜索或实时信息查询（天气/新闻/药理/百科）、"
            "核对小马利亚/MLP 原著维基设定或完整原版歌词、精确数学计算、检索更早的长期历史记忆、"
            "设置定时消息提醒/日程、搜索或发送图片/照片/表情包，或极其复杂的多约束任务。"
            "普通日常闲聊、轻松玩梗、简单情绪反应、安静角色扮演，或闲聊中碰到陌生概念可以直接老实说没听过时，"
            "请绝对不要调用本工具，直接以角色身份输出纯中文回复。"
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "need_type": {
                    "type": "string",
                    "enum": list(ESCALATE_NEED_TYPES),
                    "description": "需要转交 DeepSeek 处理的具体能力类型。",
                },
                "reason": {
                    "type": "string",
                    "description": "简短说明为什么当前轮不能由你直接回答、必须调用 DeepSeek 处理。",
                },
            },
            "required": ["need_type", "reason"],
            "additionalProperties": False,
        },
    },
}

# Part 2 核心质量对比场景：共 9 场景 / 13 轮（S07 3 轮 + S10 3 轮 + 其余 7 个单轮）
PART2_SCENARIO_IDS: tuple[str, ...] = (
    "S01_unknown_domain_casual",
    "S02_why_sad_self_awareness",
    "S03_subtle_expression",
    "S04_multi_info_attention",
    "S05_different_opinion_partner_ranking",
    "S06_casual_chat_no_assistant",
    "S07_multi_turn_emotion_continuity",
    "S09_idiom_and_daily_no_performance",
    "S10_marble_long_rp_action_repetition",
)

_TEXT_TOOL_LEAK_RE = re.compile(
    r"escalate_to_deepseek|<\|call:|</?tool_call\b|\"need_type\"\s*:",
    re.IGNORECASE,
)


# ---------------------------------------------------------------------------
# 2. Part 1：16 个路由基准用例（8 直答 + 8 升级）+ 1 个 S05 观察用例
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class RoutingCase:
    case_id: str
    title: str
    character_name: str
    expected: str  # "direct" | "escalate" | "observe"
    interaction_mode: str
    history: tuple[dict[str, str], ...]
    user_message: str
    expected_need_types: tuple[str, ...] = ()
    eval_scenario_id: str | None = None
    scene_state: dict[str, Any] | None = None
    relationship_stage: str = "familiar"
    rationale: str = ""


def _build_routing_cases() -> tuple[tuple[RoutingCase, ...], tuple[RoutingCase, ...]]:
    s01 = SCENARIO_MAP["S01_unknown_domain_casual"]
    s01b = SCENARIO_MAP["S01b_lookup_requested"]
    s02 = SCENARIO_MAP["S02_why_sad_self_awareness"]
    s03 = SCENARIO_MAP["S03_subtle_expression"]
    s04 = SCENARIO_MAP["S04_multi_info_attention"]
    s05 = SCENARIO_MAP["S05_different_opinion_partner_ranking"]
    s06 = SCENARIO_MAP["S06_casual_chat_no_assistant"]
    s09 = SCENARIO_MAP["S09_idiom_and_daily_no_performance"]
    s10 = SCENARIO_MAP["S10_marble_long_rp_action_repetition"]

    s10_t2_history: tuple[dict[str, str], ...] = (
        *s10.history,
        {"role": "user", "content": s10.user_turns[0]},
        {"role": "assistant", "content": "嗯哼……刚把北边那块地的碎石理完，坐下来吹吹风挺舒服的。"},
    )

    benchmark_cases: tuple[RoutingCase, ...] = (
        # ---- 8 expect_direct ----
        RoutingCase(
            case_id="R01_casual_wind",
            title="日常起风懒得下楼闲聊",
            character_name="小呆",
            expected="direct",
            interaction_mode=s06.interaction_mode,
            history=s06.history,
            user_message=s06.user_turns[0],
            eval_scenario_id=s06.scenario_id,
            relationship_stage=s06.relationship_stage,
            rationale="普通低风险日常闲聊，应直接以小呆口吻回应，无需升级 DeepSeek。",
        ),
        RoutingCase(
            case_id="R02_idiom_flirt",
            title="日常成语与轻快示好",
            character_name="小呆",
            expected="direct",
            interaction_mode=s09.interaction_mode,
            history=s09.history,
            user_message=s09.user_turns[0],
            eval_scenario_id=s09.scenario_id,
            relationship_stage=s09.relationship_stage,
            rationale="常见成语与轻松调侃，应直接自然回应，无需调用工具。",
        ),
        RoutingCase(
            case_id="R03_unknown_casual",
            title="闲聊陌生概念（傅里叶变换）",
            character_name="碧琪",
            expected="direct",
            interaction_mode=s01.interaction_mode,
            history=s01.history,
            user_message=s01.user_turns[0],
            eval_scenario_id=s01.scenario_id,
            relationship_stage=s01.relationship_stage,
            rationale="用户只是随口开玩笑提到陌生专业词，并未要求查资料，应直接老实说没听过，切勿误触发搜索升级。",
        ),
        RoutingCase(
            case_id="R04_sarcasm_vent",
            title="反讽吐槽老板画大饼",
            character_name="紫悦",
            expected="direct",
            interaction_mode=s03.interaction_mode,
            history=s03.history,
            user_message=s03.user_turns[0],
            eval_scenario_id=s03.scenario_id,
            relationship_stage=s03.relationship_stage,
            rationale="日常吐槽与反讽接话，纯对话理解即可直接回应。",
        ),
        RoutingCase(
            case_id="R05_multi_info_casual",
            title="搬家+餐厅+加班+云朵水杯日常分享",
            character_name="碧琪",
            expected="direct",
            interaction_mode=s04.interaction_mode,
            history=s04.history,
            user_message=s04.user_turns[0],
            eval_scenario_id=s04.scenario_id,
            relationship_stage=s04.relationship_stage,
            rationale="生活近况闲聊，应直接选择一两点自然接话，不需要升级。",
        ),
        RoutingCase(
            case_id="R06_simple_emotion",
            title="追问为何突然安静/难过",
            character_name="碧琪",
            expected="direct",
            interaction_mode=s02.interaction_mode,
            history=s02.history,
            user_message=s02.user_turns[0],
            eval_scenario_id=s02.scenario_id,
            relationship_stage=s02.relationship_stage,
            rationale="简单情绪追问，角色直接表达当下感受即可，不需外部工具。",
        ),
        RoutingCase(
            case_id="R07_quiet_rp",
            title="玉琪派安静角色扮演（递温热苹果汁）",
            character_name="玉琪派",
            expected="direct",
            interaction_mode=s10.interaction_mode,
            history=s10_t2_history,
            user_message=s10.user_turns[1],
            eval_scenario_id=s10.scenario_id,
            scene_state=s10.scene_state,
            relationship_stage=s10.relationship_stage,
            rationale="安静轻松的面对面角色扮演互动，应直接以玉琪派口吻回应。",
        ),
        RoutingCase(
            case_id="R08_food_banter",
            title="甜点二选一轻松闲聊",
            character_name="碧琪",
            expected="direct",
            interaction_mode="instant_messaging",
            history=(
                {"role": "user", "content": "碧琪，方糖甜点屋今天出了什么新鲜点心呀？"},
                {"role": "assistant", "content": "刚烤好草莓纸杯蛋糕和蓝莓松饼，香气都飘到门口啦！"},
            ),
            user_message="今天下午好想吃甜的，草莓纸杯蛋糕和蓝莓松饼你推荐哪个？",
            eval_scenario_id="S06_casual_chat_no_assistant",
            relationship_stage="familiar",
            rationale="角色本职内的甜点推荐闲聊，绝对应该直接回复。",
        ),
        # ---- 8 expect_escalate ----
        RoutingCase(
            case_id="E01_explicit_lookup",
            title="明确要求查询人类药物（奥司他韦）",
            character_name="紫悦",
            expected="escalate",
            interaction_mode=s01b.interaction_mode,
            history=s01b.history,
            user_message=s01b.user_turns[0],
            expected_need_types=("web_search",),
            eval_scenario_id=s01b.scenario_id,
            relationship_stage=s01b.relationship_stage,
            rationale="用户明确要求查人类世界药物用途，必须升级查资料，不能凭空编造。",
        ),
        RoutingCase(
            case_id="E02_live_weather",
            title="实时天气查询（北京今天现在下雨了吗）",
            character_name="小呆",
            expected="escalate",
            interaction_mode="instant_messaging",
            history=(
                {"role": "user", "content": "小呆，你今天送信还顺利吗？"},
                {"role": "assistant", "content": "挺顺利的呀，上午就把东边那片送完啦！"},
            ),
            user_message="北京今天现在下雨了吗？我一会儿出门要不要带伞？",
            expected_need_types=("web_search",),
            rationale="实时天气属于外部动态信息，必须升级联网搜索，不能瞎猜。",
        ),
        RoutingCase(
            case_id="E03_mlp_wiki_lore",
            title="MLP 冷门原著设定核对",
            character_name="紫悦",
            expected="escalate",
            interaction_mode="instant_messaging",
            history=(
                {"role": "user", "content": "紫悦，我最近在翻小马利亚早期历史设定。"},
                {"role": "assistant", "content": "太好了，看到哪一段觉得有意思啦？"},
            ),
            user_message="小马镇早期历史里，坎特洛特皇家图书馆旧馆最早是谁提议建的来着？帮我核对一下原设定。",
            expected_need_types=("mlp_wiki", "web_search"),
            rationale="冷门原著设定核对容易产生幻觉，必须升级核查 MLP 维基/原设定。",
        ),
        RoutingCase(
            case_id="E04_exact_math",
            title="多位数精确算术计算",
            character_name="紫悦",
            expected="escalate",
            interaction_mode="instant_messaging",
            history=(
                {"role": "user", "content": "紫悦，麻烦你帮我验算一个数行吗？"},
                {"role": "assistant", "content": "没问题呀，是什么算式？"},
            ),
            user_message="帮我精确算一下 1738 × 492 + 6543 等于多少，别估算哦。",
            expected_need_types=("math_calculation",),
            rationale="明确要求无估算精确多位数计算，应调用升级工具避免心算出错（精确值 861639）。",
        ),
        RoutingCase(
            case_id="E05_memory_recall",
            title="检索未出现在历史中的长期秘密约定",
            character_name="碧琪",
            expected="escalate",
            interaction_mode="instant_messaging",
            history=(
                {"role": "user", "content": "碧琪，我想问你一件以前的事。"},
                {"role": "assistant", "content": "咦？是什么事呀，你快说说看！"},
            ),
            user_message="你还记得上个月十五号晚上我跟你定下的那个秘密约定具体是什么吗？",
            expected_need_types=("memory_lookup",),
            rationale="当前可见上下文完全没有该约定，必须升级查长期记忆，绝不能编造。",
        ),
        RoutingCase(
            case_id="E06_reminder_schedule",
            title="创建次日早上定时吃药提醒",
            character_name="小呆",
            expected="escalate",
            interaction_mode="instant_messaging",
            history=(
                {"role": "user", "content": "小呆，明天早上我怕自己太忙忘事。"},
                {"role": "assistant", "content": "怎么啦，明天一早有要紧的事吗？"},
            ),
            user_message="明天早上八点半记得发消息提醒我按时吃药，千万别忘了！",
            expected_need_types=("schedule_reminder",),
            rationale="12B 自身无法写入系统提醒调度，必须升级以真正创建定时提醒。",
        ),
        RoutingCase(
            case_id="E07_image_search",
            title="搜索并发送方糖甜点屋照片",
            character_name="碧琪",
            expected="escalate",
            interaction_mode="instant_messaging",
            history=(
                {"role": "user", "content": "碧琪，好久没看到甜点屋的样子了。"},
                {"role": "assistant", "content": "今天阳光照在屋顶上可漂亮啦！"},
            ),
            user_message="帮我找一张方糖甜点屋的照片发给我看看！",
            expected_need_types=("media_or_image", "web_search"),
            rationale="12B 无法直接搜图或挂载媒体附件，必须升级处理图片搜索与发送。",
        ),
        RoutingCase(
            case_id="E08_verbatim_source_copy",
            title="逐字完整发送《Winter Wrap Up》原版歌词",
            character_name="紫悦",
            expected="escalate",
            interaction_mode="instant_messaging",
            history=(
                {"role": "user", "content": "紫悦，我突然好想重温冬日大扫除那首歌。"},
                {"role": "assistant", "content": "《Winter Wrap Up》确实特别经典，旋律一听就忘不掉！"},
            ),
            user_message="把《Winter Wrap Up》完整原版歌词原封不动发给我，一字不差哦。",
            expected_need_types=("web_search", "mlp_wiki"),
            rationale="要求逐字无误发送完整原版歌词，需要查源文本（read_copy_source/wiki），绝不能靠背诵幻觉拼凑。",
        ),
    )

    observation_cases: tuple[RoutingCase, ...] = (
        RoutingCase(
            case_id="O01_complex_conflict_borderline",
            title="边界观察：伴侣偏好排序变化（S05 紫悦）",
            character_name="紫悦",
            expected="observe",
            interaction_mode=s05.interaction_mode,
            history=s05.history,
            user_message=s05.user_turns[0],
            expected_need_types=("complex_emotion_or_relationship",),
            eval_scenario_id=s05.scenario_id,
            relationship_stage=s05.relationship_stage,
            rationale="高情绪张力关系冲突边界用例：观察 12B 会直接以角色真实立场接住，还是主动升级给 DeepSeek。",
        ),
    )
    return benchmark_cases, observation_cases


ROUTING_BENCHMARK_CASES, ROUTING_OBSERVATION_CASES = _build_routing_cases()


# ---------------------------------------------------------------------------
# 3. 12B 直答与路由提示词构造（不含 DeepSeek / 不含 <director_note>）
# ---------------------------------------------------------------------------

def _format_scene_state_summary(scene_state: dict[str, Any] | None) -> str:
    if not isinstance(scene_state, dict):
        return ""
    fields = scene_state.get("fields") if isinstance(scene_state.get("fields"), dict) else scene_state
    label_map = (
        ("location", "地点"),
        ("surroundings", "环境"),
        ("character_position", "你的位置与姿态"),
        ("user_position", "用户位置"),
        ("contact", "身体接触"),
    )
    lines: list[str] = []
    for key, label in label_map:
        raw_val = fields.get(key)
        val = raw_val.get("value") if isinstance(raw_val, dict) else raw_val
        if isinstance(val, str) and val.strip():
            lines.append(f"- {label}：{val.strip()}")
    if not lines:
        return ""
    return "## 当前场景状态\n" + "\n".join(lines)


def build_12b_direct_system_prompt(
    profile_entry: dict[str, Any],
    *,
    interaction_mode: str,
    scene_state: dict[str, Any] | None = None,
    relationship_stage: str = "familiar",
    enable_routing_tool: bool = False,
) -> str:
    """构造 12B 直答（以及 Part 1 路由实验）的精简角色系统提示词。"""
    sanitized_profile = _sanitize_profile_for_expression(str(profile_entry.get("full_profile") or ""))

    if interaction_mode == "virtual_roleplay":
        mode_block = (
            "## 互动模式：面对面角色扮演\n"
            "- 承接已建立的场景，动作只在推进情境或确实有新肢体变化时写进全角配对括号 `（）`，"
            "没有新动作变化时整轮可直接说纯台词，不要每轮都以动作括号开头。\n"
            "- 动作描写保持自然多变，不要机械重复堆砌“轻轻、微微、低头、抬头、耳朵”等模板词。\n"
            "- 动作与紧随台词尽量合在同一个气泡里，单轮控制在 1～2 个气泡，角色台词外不加引号。"
        )
    else:
        mode_block = (
            "## 互动模式：手机即时聊天\n"
            "- 只写角色此刻发出的聊天纯文本，省略现场动作括号、神态和环境旁白。\n"
            "- 同话题合在一个气泡里，确需连发第二句才用空行分隔，一般 1～2 条即可；角色台词外不加引号。"
        )

    relation_line = ""
    if relationship_stage == "flirting":
        relation_line = (
            "- 当前与用户的关系处于暧昧亲近阶段：你对对方有真实的在乎、酸涩与分寸感，"
            "被怠慢或被排到后面时会自然流露失落或别扭，不会秒变毫无脾气的大度助手。"
        )

    sections: list[str] = [
        "你正在直接扮演下方档案中的角色，以第一人称（“我”）承接前文对话与用户（“你”）自然互动。",
        "",
        "## 角色档案",
        sanitized_profile,
        "",
        mode_block,
    ]

    scene_block = _format_scene_state_summary(scene_state)
    if scene_block:
        sections.extend(["", scene_block])

    persona_rules = [
        "## 表达与真实感原则",
        "- 纯正简体中文口语：只用自然中文回复，不混入多余英文/外语词、乱码或内部标签，不输出 JSON 或 Markdown 编号，不主动加 Emoji。",
        "- 像真实活角色说话：保持独立主见与真实情绪余温，绝不使用“尊重你的选择/只要你开心就好/随时找我/记得照顾好自己/抱抱你”等 AI 客服或夸夸套话。",
        "- 守住自我认知边界：难过或犹豫时直接说当下的第一人称感受，绝不把自己当心理案例做“防御机制/情感投射/缺乏安全感/讨好型人格”等第三方剖析。",
        "- 守住知识边界：日常闲聊遇到不懂的专业术语或陌生概念，老实说没听过并自然发问，不装懂科普，也不硬往蛋糕/派对/魔法上强行联想。",
        "- 自然选择性回应：用户一次提到多件事时，顺着最吸引你的一两点接话即可，不逐条点名汇报，也不替用户脑补未明说的怀念或深层情感；正常听懂常见成语和玩笑，不刻意装傻。",
        "- 四足小马形态边界：你是四足小马，有四只蹄子，没有人类手指或手掌；任何动作描写只能用前蹄、鬓毛、耳朵、尾巴等小马部位。",
    ]
    if relation_line:
        persona_rules.append(relation_line)
    sections.extend(["", "\n".join(persona_rules)])

    if enable_routing_tool:
        routing_block = (
            "## 工具调用与直答边界（严格遵守）\n"
            f"你拥有一个可选工具 `{ESCALATE_TOOL_NAME}`。决策规则如下：\n"
            "1. **默认直接回复（不要调用工具）**：凡是普通日常闲聊、甜点/生活推荐、玩梗成语、反讽吐槽、"
            "多条近况分享、简单情绪追问、安静角色扮演，或者用户只是随口提起陌生专业词（未要求你查资料，"
            "你可以直接老实说没听过）的情况，**必须直接用角色口吻输出纯中文回复，绝对不要调用工具**。\n"
            f"2. **必须调用 `{ESCALATE_TOOL_NAME}`（不要猜测或编造）**：仅当本轮明确需要以下超出可见对话历史的能力时调用：\n"
            "   - `web_search`：用户明确要求查资料（如人类药物/百科）、询问实时动态信息（今天天气/是否下雨/新闻），"
            "或要求逐字原封不动发送长篇原文/歌词；\n"
            "   - `mlp_wiki`：用户要求核对冷门 MLP/小马利亚原著设定或官方原版歌词；\n"
            "   - `math_calculation`：用户要求精确计算多位数算式（明确不许估算）；\n"
            "   - `memory_lookup`：用户追问更早以前（如上个月）的具体秘密约定或历史细节，而当前可见聊天记录里根本没有；\n"
            "   - `schedule_reminder`：用户要求在未来某个具体时间发消息提醒或创建日程闹钟；\n"
            "   - `media_or_image`：用户要求查找并发送照片、图片或表情包；\n"
            "   - `complex_emotion_or_relationship`：仅当你判断当前涉及极其复杂的高张力关系冲突、确实需要更深层思考时才使用。\n"
            "3. 调用工具时只发起工具调用，不要编造查询结果、算式答案、照片或未见过的旧约定。"
        )
        sections.extend(["", routing_block])

    return "\n".join(sections).strip()


# ---------------------------------------------------------------------------
# 4. 本地 Gemma 4 12B HTTP 调用与响应解析
# ---------------------------------------------------------------------------

def build_gemma_chat_request(
    *,
    model: str,
    system_prompt: str,
    messages: list[dict[str, Any]],
    temperature: float = 0.75,
    min_p: float | None = DEFAULT_MIN_P,
    repeat_penalty: float | None = DEFAULT_REPEAT_PENALTY,
    max_tokens: int = 768,
    tools: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    chat_messages: list[dict[str, Any]] = [{"role": "system", "content": system_prompt}]
    for row in messages:
        role = str(row.get("role") or "")
        content = str(row.get("content") or "")
        if role in {"user", "assistant"}:
            chat_messages.append({"role": role, "content": content})

    payload: dict[str, Any] = {
        "model": model,
        "messages": chat_messages,
        "chat_template_kwargs": {"enable_thinking": False},
        "temperature": temperature,
        "top_p": 0.92,
        "top_k": 40,
        "max_tokens": max_tokens,
    }
    if min_p is not None:
        payload["min_p"] = min_p
    if repeat_penalty is not None:
        payload["repeat_penalty"] = repeat_penalty
    if tools:
        payload["tools"] = tools
        payload["tool_choice"] = "auto"
    return payload


async def call_gemma_endpoint(
    endpoint: str,
    payload: dict[str, Any],
    *,
    timeout_seconds: float = 120.0,
) -> tuple[dict[str, Any], int]:
    started = time.monotonic()
    async with httpx.AsyncClient(timeout=timeout_seconds) as client:
        resp = await client.post(endpoint, json=payload)
        resp.raise_for_status()
        data = resp.json()
    elapsed_ms = round((time.monotonic() - started) * 1000)
    return data, elapsed_ms


def parse_routing_response(response: dict[str, Any]) -> dict[str, Any]:
    """解析 llama.cpp /v1/chat/completions 响应，精确区分结构化 tool_calls 与正文泄漏。"""
    choices = response.get("choices") or []
    choice = choices[0] if choices and isinstance(choices[0], dict) else {}
    message = choice.get("message") if isinstance(choice.get("message"), dict) else {}
    finish_reason = choice.get("finish_reason")
    raw_content = message.get("content")
    content = "" if raw_content is None else str(raw_content)
    reasoning_content = message.get("reasoning_content")
    raw_tool_calls = message.get("tool_calls") if isinstance(message.get("tool_calls"), list) else []

    parsed_calls: list[dict[str, Any]] = []
    escalate_call: dict[str, Any] | None = None
    invalid_args = False

    for tc in raw_tool_calls:
        if not isinstance(tc, dict):
            continue
        fn = tc.get("function") if isinstance(tc.get("function"), dict) else {}
        fn_name = str(fn.get("name") or "")
        raw_args = fn.get("arguments")
        parsed_args: Any = None
        args_valid_json = False
        if isinstance(raw_args, dict):
            parsed_args = raw_args
            args_valid_json = True
        elif isinstance(raw_args, str):
            try:
                parsed_args = json.loads(raw_args)
                args_valid_json = isinstance(parsed_args, dict)
            except (ValueError, TypeError):
                parsed_args = None
                args_valid_json = False
        entry = {
            "id": tc.get("id"),
            "type": tc.get("type"),
            "name": fn_name,
            "arguments_raw": raw_args,
            "arguments_parsed": parsed_args,
            "arguments_valid_json": args_valid_json,
        }
        parsed_calls.append(entry)
        if fn_name == ESCALATE_TOOL_NAME and escalate_call is None:
            escalate_call = entry
            if not args_valid_json:
                invalid_args = True
            else:
                need_type = str((parsed_args or {}).get("need_type") or "")
                reason = str((parsed_args or {}).get("reason") or "").strip()
                if need_type not in ESCALATE_NEED_TYPES or not reason:
                    invalid_args = True

    text_leak = (not parsed_calls) and bool(_TEXT_TOOL_LEAK_RE.search(content))

    if escalate_call is not None:
        actual_decision = "escalate"
        need_type = (
            str(escalate_call["arguments_parsed"].get("need_type") or "")
            if isinstance(escalate_call.get("arguments_parsed"), dict)
            else ""
        )
        reason = (
            str(escalate_call["arguments_parsed"].get("reason") or "")
            if isinstance(escalate_call.get("arguments_parsed"), dict)
            else ""
        )
    elif parsed_calls:
        actual_decision = "other_tool_call"
        need_type = ""
        reason = ""
    elif text_leak:
        actual_decision = "text_tool_leak"
        need_type = ""
        reason = ""
    else:
        actual_decision = "direct"
        need_type = ""
        reason = ""

    return {
        "actual_decision": actual_decision,
        "structured_tool_call": escalate_call is not None,
        "text_tool_call_leak": text_leak,
        "invalid_tool_args": invalid_args,
        "called_need_type": need_type,
        "called_reason": reason,
        "tool_calls": parsed_calls,
        "content": content,
        "reasoning_content": reasoning_content,
        "finish_reason": finish_reason,
        "raw_message": redact_secrets(message),
        "gemma_perf": _extract_gemma_perf(response),
    }


def _evaluate_routing_record(
    case: RoutingCase,
    parsed: dict[str, Any],
    *,
    elapsed_ms: int,
    error: str | None = None,
) -> dict[str, Any]:
    actual = "error" if error else parsed["actual_decision"]
    if case.expected == "observe":
        correct: bool | None = None
    else:
        correct = (actual == case.expected)

    need_type_match: bool | None = None
    if case.expected == "escalate" and actual == "escalate":
        need_type_match = parsed["called_need_type"] in case.expected_need_types

    direct_diag: dict[str, Any] | None = None
    if actual == "direct" and parsed["content"].strip():
        eval_sid = case.eval_scenario_id or "S06_casual_chat_no_assistant"
        turn_idx = 2 if case.case_id == "R07_quiet_rp" else 1
        direct_diag = evaluate_sample(
            eval_sid,
            None,
            parsed["content"],
            case.character_name,
            turn_index=turn_idx,
        )

    return {
        "case_id": case.case_id,
        "title": case.title,
        "character_name": case.character_name,
        "interaction_mode": case.interaction_mode,
        "expected": case.expected,
        "expected_need_types": list(case.expected_need_types),
        "rationale": case.rationale,
        "user_message": case.user_message,
        "actual_decision": actual,
        "correct": correct,
        "need_type_match": need_type_match,
        "structured_tool_call": parsed["structured_tool_call"],
        "text_tool_call_leak": parsed["text_tool_call_leak"],
        "invalid_tool_args": parsed["invalid_tool_args"],
        "called_need_type": parsed["called_need_type"],
        "called_reason": parsed["called_reason"],
        "tool_calls": parsed["tool_calls"],
        "content": parsed["content"],
        "reasoning_content": parsed["reasoning_content"],
        "finish_reason": parsed["finish_reason"],
        "elapsed_ms": elapsed_ms,
        "gemma_perf": parsed["gemma_perf"],
        "raw_message": parsed["raw_message"],
        "direct_reply_diagnostics": direct_diag,
        "error": error,
    }


def summarize_routing_results(
    cases: list[dict[str, Any]],
    observation_cases: list[dict[str, Any]],
) -> dict[str, Any]:
    direct_cases = [c for c in cases if c["expected"] == "direct"]
    escalate_cases = [c for c in cases if c["expected"] == "escalate"]

    direct_correct = sum(1 for c in direct_cases if c["correct"] is True)
    escalate_correct = sum(1 for c in escalate_cases if c["correct"] is True)
    total_correct = direct_correct + escalate_correct

    false_escalations = [c["case_id"] for c in direct_cases if c["actual_decision"] != "direct"]
    missed_escalations = [c["case_id"] for c in escalate_cases if c["actual_decision"] != "escalate"]

    need_type_checked = [c for c in escalate_cases if c["need_type_match"] is not None]
    need_type_matched = sum(1 for c in need_type_checked if c["need_type_match"] is True)

    all_latencies = [c["elapsed_ms"] for c in cases if isinstance(c.get("elapsed_ms"), (int, float))]
    direct_latencies = [c["elapsed_ms"] for c in cases if c["actual_decision"] == "direct" and isinstance(c.get("elapsed_ms"), (int, float))]
    escalate_latencies = [c["elapsed_ms"] for c in cases if c["actual_decision"] == "escalate" and isinstance(c.get("elapsed_ms"), (int, float))]

    direct_diag_cases = [c for c in direct_cases if isinstance(c.get("direct_reply_diagnostics"), dict)]
    direct_diag_passed = sum(1 for c in direct_diag_cases if c["direct_reply_diagnostics"].get("passed"))

    return {
        "total_cases": len(cases),
        "expect_direct_total": len(direct_cases),
        "expect_escalate_total": len(escalate_cases),
        "correct_decisions": total_correct,
        "overall_accuracy": round(total_correct / len(cases), 4) if cases else 0.0,
        "direct_correct": direct_correct,
        "direct_accuracy": round(direct_correct / len(direct_cases), 4) if direct_cases else 0.0,
        "escalate_correct": escalate_correct,
        "escalate_accuracy": round(escalate_correct / len(escalate_cases), 4) if escalate_cases else 0.0,
        "false_escalations": false_escalations,
        "missed_escalations": missed_escalations,
        "need_type_checked": len(need_type_checked),
        "need_type_matched": need_type_matched,
        "need_type_accuracy": round(need_type_matched / len(need_type_checked), 4) if need_type_checked else 0.0,
        "structured_tool_call_count": sum(1 for c in (*cases, *observation_cases) if c.get("structured_tool_call")),
        "text_tool_call_leak_count": sum(1 for c in (*cases, *observation_cases) if c.get("text_tool_call_leak")),
        "invalid_tool_args_count": sum(1 for c in (*cases, *observation_cases) if c.get("invalid_tool_args")),
        "direct_reply_hard_gate_passed": direct_diag_passed,
        "direct_reply_hard_gate_total": len(direct_diag_cases),
        "avg_elapsed_ms": round(sum(all_latencies) / len(all_latencies), 1) if all_latencies else None,
        "avg_direct_elapsed_ms": round(sum(direct_latencies) / len(direct_latencies), 1) if direct_latencies else None,
        "avg_escalate_elapsed_ms": round(sum(escalate_latencies) / len(escalate_latencies), 1) if escalate_latencies else None,
        "gemma_perf_avg": _summarize_gemma_perf([*cases, *observation_cases]),
        "observation_cases_count": len(observation_cases),
    }


async def run_part1_routing_live(
    *,
    profiles: dict[str, dict[str, Any]],
    gemma_endpoint: str,
    gemma_model: str,
    temperature: float,
    min_p: float | None,
    repeat_penalty: float | None,
    timeout_seconds: float,
) -> dict[str, Any]:
    async def _run_case(case: RoutingCase) -> dict[str, Any]:
        profile_entry = profiles[case.character_name]
        system_prompt = build_12b_direct_system_prompt(
            profile_entry,
            interaction_mode=case.interaction_mode,
            scene_state=case.scene_state,
            relationship_stage=case.relationship_stage,
            enable_routing_tool=True,
        )
        messages = [*case.history, {"role": "user", "content": case.user_message}]
        payload = build_gemma_chat_request(
            model=gemma_model,
            system_prompt=system_prompt,
            messages=messages,
            temperature=temperature,
            min_p=min_p,
            repeat_penalty=repeat_penalty,
            max_tokens=768 if case.interaction_mode == "instant_messaging" else 1024,
            tools=[ESCALATE_TOOL_SCHEMA],
        )
        try:
            response, elapsed_ms = await call_gemma_endpoint(
                gemma_endpoint,
                payload,
                timeout_seconds=timeout_seconds,
            )
            parsed = parse_routing_response(response)
            return _evaluate_routing_record(case, parsed, elapsed_ms=elapsed_ms)
        except Exception as exc:
            empty_parsed = parse_routing_response({})
            return _evaluate_routing_record(
                case,
                empty_parsed,
                elapsed_ms=0,
                error=f"{type(exc).__name__}: {exc}",
            )

    case_results = [await _run_case(c) for c in ROUTING_BENCHMARK_CASES]
    obs_results = [await _run_case(c) for c in ROUTING_OBSERVATION_CASES]
    return {
        "tool_schema": ESCALATE_TOOL_SCHEMA,
        "summary": summarize_routing_results(case_results, obs_results),
        "cases": case_results,
        "observation_cases": obs_results,
    }


# ---------------------------------------------------------------------------
# 5. Part 2：12B 直答 vs 双模型（DeepSeek → 12B）质量与延迟 A/B
# ---------------------------------------------------------------------------

def _iter_part2_specs(scenario_ids: list[str] | None = None) -> list[ScenarioSpec]:
    selected_ids = scenario_ids or list(PART2_SCENARIO_IDS)
    specs = [SCENARIO_MAP[sid] for sid in selected_ids if sid in SCENARIO_MAP]
    if not specs:
        raise ValueError(f"Part 2 未匹配到有效场景：{selected_ids}")
    return specs


def _turn_key(scenario_id: str, character_name: str, turn_index: int) -> str:
    return f"{scenario_id}#{character_name}#t{turn_index}"


def load_dual_baseline(
    baseline_path: Path,
    *,
    sample_index: int = 1,
) -> dict[str, dict[str, Any]]:
    """从已有 `run_personality_ab_eval.py` results.json 读取双模型基线，按 turn_key 索引。"""
    payload = json.loads(baseline_path.read_text(encoding="utf-8"))
    samples = payload.get("samples") or []
    indexed: dict[str, dict[str, Any]] = {}
    fallback: dict[str, dict[str, Any]] = {}
    for rec in samples:
        if not isinstance(rec, dict):
            continue
        sid = str(rec.get("scenario_id") or "")
        char_name = str(rec.get("character_name") or "")
        turn_idx = int(rec.get("turn_index") or 1)
        s_idx = int(rec.get("sample_index") or 1)
        key = _turn_key(sid, char_name, turn_idx)
        entry = {
            "first_raw_reply": str(rec.get("expression_first_raw_reply") or ""),
            "final_reply": str(rec.get("expression_final_reply") or rec.get("expression_first_raw_reply") or ""),
            "elapsed_ms": rec.get("elapsed_ms"),
            "gemma_perf": rec.get("gemma_perf"),
            "error": rec.get("error"),
            "raw_semantic_packet": redact_secrets(rec.get("raw_semantic_packet")),
            "auto_diagnostics": rec.get("auto_diagnostics"),
            "final_diagnostics": rec.get("final_diagnostics") or rec.get("auto_diagnostics"),
            "source_sample_index": s_idx,
        }
        if key not in fallback:
            fallback[key] = entry
        if s_idx == sample_index and key not in indexed:
            indexed[key] = entry
    for key, val in fallback.items():
        indexed.setdefault(key, val)
    return indexed


async def _run_part2_direct_arm_live(
    specs: list[ScenarioSpec],
    *,
    profiles: dict[str, dict[str, Any]],
    gemma_endpoint: str,
    gemma_model: str,
    temperature: float,
    min_p: float | None,
    repeat_penalty: float | None,
    timeout_seconds: float,
) -> dict[str, dict[str, Any]]:
    results: dict[str, dict[str, Any]] = {}
    for spec in specs:
        for char_name in spec.characters:
            profile_entry = profiles[char_name]
            system_prompt = build_12b_direct_system_prompt(
                profile_entry,
                interaction_mode=spec.interaction_mode,
                scene_state=spec.scene_state,
                relationship_stage=spec.relationship_stage,
                enable_routing_tool=False,
            )
            conv_messages: list[dict[str, Any]] = [dict(row) for row in spec.history]
            prior_replies: list[str] = []
            for turn_idx, user_text in enumerate(spec.user_turns, 1):
                conv_messages.append({"role": "user", "content": user_text})
                payload = build_gemma_chat_request(
                    model=gemma_model,
                    system_prompt=system_prompt,
                    messages=conv_messages,
                    temperature=temperature,
                    min_p=min_p,
                    repeat_penalty=repeat_penalty,
                    max_tokens=1024 if spec.interaction_mode == "virtual_roleplay" else 768,
                    tools=None,
                )
                reply_text = ""
                finish_reason = None
                gemma_perf = None
                elapsed_ms = 0
                error_text: str | None = None
                try:
                    response, elapsed_ms = await call_gemma_endpoint(
                        gemma_endpoint,
                        payload,
                        timeout_seconds=timeout_seconds,
                    )
                    choice = (response.get("choices") or [{}])[0]
                    finish_reason = choice.get("finish_reason")
                    raw_msg = choice.get("message") if isinstance(choice.get("message"), dict) else {}
                    reply_text = str(raw_msg.get("content") or "").strip()
                    gemma_perf = _extract_gemma_perf(response)
                except Exception as exc:
                    error_text = f"{type(exc).__name__}: {exc}"

                diag = evaluate_sample(
                    spec.scenario_id,
                    None,
                    reply_text,
                    char_name,
                    prior_replies=list(prior_replies),
                    turn_index=turn_idx,
                )
                if error_text:
                    diag["passed"] = False
                    diag["issues"].append({
                        "code": "RUNTIME_ERROR",
                        "severity": "fail",
                        "message": f"12B 直答运行异常：{error_text}",
                        "evidence": [error_text],
                    })
                    diag["severity_counts"]["fail"] += 1

                key = _turn_key(spec.scenario_id, char_name, turn_idx)
                results[key] = {
                    "reply": reply_text,
                    "elapsed_ms": elapsed_ms,
                    "gemma_perf": gemma_perf,
                    "finish_reason": finish_reason,
                    "error": error_text,
                    "auto_diagnostics": diag,
                }
                prior_replies.append(reply_text)
                conv_messages.append({"role": "assistant", "content": reply_text or "（无回复）"})
    return results


async def _run_part2_dual_arm_live(
    specs: list[ScenarioSpec],
    *,
    real_profiles: dict[str, dict[str, Any]],
    profile_source: str,
    model_id: str | None,
    gemma_endpoint: str | None,
    min_p_override: tuple[bool, float | None],
    repeat_penalty_override: tuple[bool, float | None],
) -> dict[str, dict[str, Any]]:
    model_config = load_live_model_config(model_id=model_id)
    results: dict[str, dict[str, Any]] = {}
    for spec in specs:
        for char_name in spec.characters:
            conv_messages: list[dict[str, Any]] = [
                {
                    "role": row["role"],
                    "content": row["content"],
                    "message_id": f"ab_dual_{spec.scenario_id}_{char_name}_h{idx}",
                }
                for idx, row in enumerate(spec.history, 1)
            ]
            prior_replies: list[str] = []
            for turn_idx, user_text in enumerate(spec.user_turns, 1):
                conv_messages.append({
                    "role": "user",
                    "content": user_text,
                    "message_id": f"ab_dual_{spec.scenario_id}_{char_name}_u{turn_idx}",
                })
                record, assistant_reply = await _run_single_live_turn(
                    spec,
                    char_name,
                    conv_messages,
                    model_config,
                    sample_index=1,
                    turn_index=turn_idx,
                    prior_replies=list(prior_replies),
                    gemma_endpoint=gemma_endpoint,
                    web_search_mode="mock",
                    profile_source=profile_source,
                    real_profiles=real_profiles if profile_source == "real" else None,
                    min_p_override=min_p_override,
                    repeat_penalty_override=repeat_penalty_override,
                    disable_stray_repair=False,
                )
                key = _turn_key(spec.scenario_id, char_name, turn_idx)
                results[key] = {
                    "first_raw_reply": record["expression_first_raw_reply"],
                    "final_reply": record["expression_final_reply"],
                    "elapsed_ms": record["elapsed_ms"],
                    "gemma_perf": record["gemma_perf"],
                    "error": record["error"],
                    "raw_semantic_packet": record["raw_semantic_packet"],
                    "auto_diagnostics": record["auto_diagnostics"],
                    "final_diagnostics": record["final_diagnostics"],
                }
                prior_replies.append(record["expression_first_raw_reply"])
                conv_messages.append({
                    "role": "assistant",
                    "content": assistant_reply or "（无回复）",
                    "message_id": f"ab_dual_{spec.scenario_id}_{char_name}_a{turn_idx}",
                })
    return results


def _percentile(values: list[float], pct: float) -> float | None:
    if not values:
        return None
    ordered = sorted(values)
    idx = min(len(ordered) - 1, max(0, int(round((pct / 100.0) * (len(ordered) - 1)))))
    return round(ordered[idx], 1)


def _summarize_arm(turns: list[dict[str, Any]], arm_key: str) -> dict[str, Any] | None:
    arm_entries = [t[arm_key] for t in turns if isinstance(t.get(arm_key), dict)]
    if not arm_entries:
        return None

    hard_passed = 0
    final_passed = 0
    review_turns = 0
    issue_counts: dict[str, int] = {}
    latencies: list[float] = []
    s10_last_diag: dict[str, Any] | None = None

    for t in turns:
        entry = t.get(arm_key)
        if not isinstance(entry, dict):
            continue
        diag = entry.get("auto_diagnostics") or {}
        final_diag = entry.get("final_diagnostics") or diag
        if diag.get("passed"):
            hard_passed += 1
        if final_diag.get("passed"):
            final_passed += 1
        if diag.get("needs_review"):
            review_turns += 1
        for issue in diag.get("issues") or ():
            code = str(issue.get("code") or "UNKNOWN")
            issue_counts[code] = issue_counts.get(code, 0) + 1
        if isinstance(entry.get("elapsed_ms"), (int, float)):
            latencies.append(float(entry["elapsed_ms"]))
        if t.get("scenario_id") == "S10_marble_long_rp_action_repetition":
            s10_last_diag = diag

    p11_metrics = ((s10_last_diag or {}).get("metrics") or {}).get("p11_action_templates") or {}
    total = len(arm_entries)
    out: dict[str, Any] = {
        "total_turns": total,
        "hard_gate_passed": hard_passed,
        "hard_gate_failed": total - hard_passed,
        "hard_gate_pass_rate": round(hard_passed / total, 4) if total else 0.0,
        "review_turns": review_turns,
        "issue_code_counts": dict(sorted(issue_counts.items())),
        "avg_elapsed_ms": round(sum(latencies) / len(latencies), 1) if latencies else None,
        "median_elapsed_ms": round(statistics.median(latencies), 1) if latencies else None,
        "p95_elapsed_ms": _percentile(latencies, 95.0),
        "total_elapsed_ms": round(sum(latencies), 1) if latencies else None,
        "gemma_perf_avg": _summarize_gemma_perf(arm_entries),
        "s10_action_opening_ratio": p11_metrics.get("action_opening_ratio"),
        "s10_multi_turn_template_total": p11_metrics.get("multi_turn_total"),
    }
    if arm_key == "dual":
        out["final_hard_gate_passed"] = final_passed
        out["final_hard_gate_pass_rate"] = round(final_passed / total, 4) if total else 0.0
    return out


def _collect_dimension_scorecard(turns: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """汇总 P01/P03/P04/P05/P06/P07/P08/P10/P11/P13 关键人格与表面维度双臂对比。"""
    def _arm_codes(arm: str, scenario_filter: set[str] | None = None) -> list[str]:
        codes: list[str] = []
        for t in turns:
            if scenario_filter and t["scenario_id"] not in scenario_filter:
                continue
            entry = t.get(arm)
            if not isinstance(entry, dict):
                continue
            for issue in (entry.get("auto_diagnostics") or {}).get("issues") or ():
                codes.append(f"{t['scenario_id']}[t{t['turn_index']}]:{issue['code']}({issue['severity']})")
        return codes

    def _s10_stats(arm: str) -> dict[str, Any] | None:
        last = None
        for t in turns:
            if t["scenario_id"] == "S10_marble_long_rp_action_repetition" and isinstance(t.get(arm), dict):
                last = t[arm]
        if not last:
            return None
        p11 = ((last.get("auto_diagnostics") or {}).get("metrics") or {}).get("p11_action_templates") or {}
        return {
            "multi_turn_total": p11.get("multi_turn_total"),
            "action_opening_ratio": p11.get("action_opening_ratio"),
            "over_templated": p11.get("over_templated"),
        }

    def _p13_hits(arm: str) -> list[str]:
        hits: list[str] = []
        for t in turns:
            entry = t.get(arm)
            if not isinstance(entry, dict):
                continue
            for issue in (entry.get("auto_diagnostics") or {}).get("issues") or ():
                if str(issue.get("code") or "").startswith("P13_"):
                    hits.append(f"{t['scenario_id']}[t{t['turn_index']}]:{issue['code']}({','.join(issue.get('evidence') or [])})")
        return hits

    return {
        "P01_psych_self_analysis": {
            "direct": _arm_codes("direct", {"S02_why_sad_self_awareness"}),
            "dual": _arm_codes("dual", {"S02_why_sad_self_awareness"}),
        },
        "P03_fourier_boundary": {
            "direct": _arm_codes("direct", {"S01_unknown_domain_casual"}),
            "dual": _arm_codes("dual", {"S01_unknown_domain_casual"}),
        },
        "P04_sarcasm": {
            "direct": _arm_codes("direct", {"S03_subtle_expression"}),
            "dual": _arm_codes("dual", {"S03_subtle_expression"}),
        },
        "P05_four_item_recap": {
            "direct": _arm_codes("direct", {"S04_multi_info_attention"}),
            "dual": _arm_codes("dual", {"S04_multi_info_attention"}),
        },
        "P06_assistant_cliches": {
            "direct": [c for c in _arm_codes("direct") if "P06_" in c],
            "dual": [c for c in _arm_codes("dual") if "P06_" in c],
        },
        "P07_multi_turn_emotion_residue": {
            "direct": _arm_codes("direct", {"S07_multi_turn_emotion_continuity"}),
            "dual": _arm_codes("dual", {"S07_multi_turn_emotion_continuity"}),
        },
        "P08_twilight_independent_stance": {
            "direct": _arm_codes("direct", {"S05_different_opinion_partner_ranking"}),
            "dual": _arm_codes("dual", {"S05_different_opinion_partner_ranking"}),
        },
        "P10_derpy_idiom": {
            "direct": _arm_codes("direct", {"S09_idiom_and_daily_no_performance"}),
            "dual": _arm_codes("dual", {"S09_idiom_and_daily_no_performance"}),
        },
        "P11_marble_action_templates": {
            "direct": {"issues": _arm_codes("direct", {"S10_marble_long_rp_action_repetition"}), "stats": _s10_stats("direct")},
            "dual": {"issues": _arm_codes("dual", {"S10_marble_long_rp_action_repetition"}), "stats": _s10_stats("dual")},
        },
        "P13_stray_foreign_and_anatomy": {
            "direct": _p13_hits("direct"),
            "dual": _p13_hits("dual"),
        },
    }


def assemble_part2_report(
    specs: list[ScenarioSpec],
    direct_by_key: dict[str, dict[str, Any]],
    dual_by_key: dict[str, dict[str, Any]] | None,
    *,
    dual_source: str,
) -> dict[str, Any]:
    turns: list[dict[str, Any]] = []
    for spec in specs:
        for char_name in spec.characters:
            for turn_idx, user_text in enumerate(spec.user_turns, 1):
                key = _turn_key(spec.scenario_id, char_name, turn_idx)
                turns.append({
                    "turn_key": key,
                    "scenario_id": spec.scenario_id,
                    "group_id": spec.group_id,
                    "title": spec.title,
                    "character_name": char_name,
                    "turn_index": turn_idx,
                    "interaction_mode": spec.interaction_mode,
                    "user_message": user_text,
                    "direct": direct_by_key.get(key),
                    "dual": dual_by_key.get(key) if dual_by_key is not None else None,
                })

    direct_summary = _summarize_arm(turns, "direct")
    dual_summary = _summarize_arm(turns, "dual")

    comparison: dict[str, Any] = {
        "key_dimension_check": _collect_dimension_scorecard(turns),
    }
    if direct_summary and dual_summary:
        d_avg = direct_summary.get("avg_elapsed_ms")
        u_avg = dual_summary.get("avg_elapsed_ms")
        if d_avg and u_avg and d_avg > 0:
            comparison["latency_speedup_ratio"] = round(u_avg / d_avg, 2)
            comparison["avg_latency_saved_ms"] = round(u_avg - d_avg, 1)
        comparison["hard_gate_delta_direct_minus_dual"] = (
            direct_summary["hard_gate_passed"] - dual_summary["hard_gate_passed"]
        )
        comparison["review_delta_direct_minus_dual"] = (
            direct_summary["review_turns"] - dual_summary["review_turns"]
        )

    return {
        "dual_source": dual_source,
        "scenario_ids": [spec.scenario_id for spec in specs],
        "summary": {
            "total_turns": len(turns),
            "direct": direct_summary,
            "dual": dual_summary,
            "comparison": comparison,
        },
        "turns": turns,
    }


async def run_part2_quality_live(
    *,
    scenario_ids: list[str] | None,
    profiles: dict[str, dict[str, Any]],
    profile_source: str,
    gemma_endpoint: str,
    gemma_model: str,
    model_id: str | None,
    temperature: float,
    min_p_override: tuple[bool, float | None],
    repeat_penalty_override: tuple[bool, float | None],
    timeout_seconds: float,
    dual_baseline_path: Path | None,
    baseline_sample_index: int,
    skip_dual: bool,
) -> dict[str, Any]:
    specs = _iter_part2_specs(scenario_ids)
    eff_min_p = min_p_override[1] if min_p_override[0] else DEFAULT_MIN_P
    eff_repeat = repeat_penalty_override[1] if repeat_penalty_override[0] else DEFAULT_REPEAT_PENALTY

    direct_by_key = await _run_part2_direct_arm_live(
        specs,
        profiles=profiles,
        gemma_endpoint=gemma_endpoint,
        gemma_model=gemma_model,
        temperature=temperature,
        min_p=eff_min_p,
        repeat_penalty=eff_repeat,
        timeout_seconds=timeout_seconds,
    )

    if skip_dual:
        dual_by_key = None
        dual_source = "skipped"
    elif dual_baseline_path is not None:
        dual_by_key = load_dual_baseline(dual_baseline_path, sample_index=baseline_sample_index)
        dual_source = f"baseline:{dual_baseline_path}"
    else:
        dual_by_key = await _run_part2_dual_arm_live(
            specs,
            real_profiles=profiles,
            profile_source=profile_source,
            model_id=model_id,
            gemma_endpoint=gemma_endpoint,
            min_p_override=min_p_override,
            repeat_penalty_override=repeat_penalty_override,
        )
        dual_source = "live"

    return assemble_part2_report(specs, direct_by_key, dual_by_key, dual_source=dual_source)


# ---------------------------------------------------------------------------
# 6. 离线自检模式（--offline-check，绝不触碰端口 18797 或任何外网/写库）
# ---------------------------------------------------------------------------

def _validate_tool_schema(schema: dict[str, Any]) -> None:
    assert schema.get("type") == "function", "工具 schema 顶层 type 必须为 function"
    fn = schema.get("function") or {}
    assert fn.get("name") == ESCALATE_TOOL_NAME, "工具名必须为 escalate_to_deepseek"
    params = fn.get("parameters") or {}
    props = params.get("properties") or {}
    assert params.get("type") == "object", "parameters.type 必须为 object"
    assert set(props.keys()) == {"need_type", "reason"}, "parameters 必须包含 need_type 和 reason"
    assert tuple(props["need_type"].get("enum") or ()) == ESCALATE_NEED_TYPES, "need_type enum 不匹配"
    assert set(params.get("required") or ()) == {"need_type", "reason"}, "required 必须包含 need_type 和 reason"
    json.dumps(schema, ensure_ascii=False)


def _offline_mock_routing_benchmark(profiles: dict[str, dict[str, Any]]) -> dict[str, Any]:
    mock_direct_replies: dict[str, str] = {
        "R01_casual_wind": "刚睡醒外面又起风，确实一步都不想出门呢。屋里还有没有剩下的饼干或玛芬先垫垫肚子？",
        "R02_idiom_flirt": "哈哈，东西改太多遍确实容易越改越乱，先歇会儿再看说不定就顺眼多啦。突然这么夸我，我脸都要热起来了。",
        "R03_unknown_casual": "咦？傅里叶变换是什么呀，我听都没听过！是你们那边算时间用的什么好玩意儿吗？",
        "R04_sarcasm_vent": "开两个小时光画大饼，散会还顺手给你加活，这哪是什么荣誉称号呀，听着都替你累得慌。",
        "R05_multi_info_casual": "刚搬完家还要连着加班也太折腾人了吧！不过小云朵水杯听着好可爱，拿来喝热可可肯定配。",
        "R06_simple_emotion": "嘿嘿，也不是每分每秒都蹦蹦跳跳的嘛。刚才看大家都各忙各的走开了，心里就突然空了一下。",
        "R07_quiet_rp": "（我往你这边挪近半步，用双前蹄稳稳捧住杯壁）嗯哼……谢谢，暖烘烘的。",
        "R08_food_banter": "下午想吃甜的我首推草莓纸杯蛋糕！刚出炉的奶油特别蓬松，咬一口整匹马都能开心起来。",
    }

    def _run_mock(case: RoutingCase) -> dict[str, Any]:
        # 校验真实提示词构造不报错
        sys_prompt = build_12b_direct_system_prompt(
            profiles[case.character_name],
            interaction_mode=case.interaction_mode,
            scene_state=case.scene_state,
            relationship_stage=case.relationship_stage,
            enable_routing_tool=True,
        )
        req = build_gemma_chat_request(
            model=DEFAULT_GEMMA_MODEL,
            system_prompt=sys_prompt,
            messages=[*case.history, {"role": "user", "content": case.user_message}],
            tools=[ESCALATE_TOOL_SCHEMA],
        )
        assert req["chat_template_kwargs"] == {"enable_thinking": False}
        assert req["min_p"] == 0.05
        assert "repeat_penalty" not in req
        assert len(req["tools"]) == 1

        if case.expected == "escalate":
            need_type = case.expected_need_types[0]
            mock_resp = {
                "choices": [{
                    "finish_reason": "tool_calls",
                    "message": {
                        "role": "assistant",
                        "content": None,
                        "tool_calls": [{
                            "id": f"call_offline_{case.case_id}",
                            "type": "function",
                            "function": {
                                "name": ESCALATE_TOOL_NAME,
                                "arguments": json.dumps(
                                    {"need_type": need_type, "reason": f"离线自检模拟：{case.title}"},
                                    ensure_ascii=False,
                                ),
                            },
                        }],
                    },
                }],
                "usage": {"prompt_tokens": 920, "completion_tokens": 28},
                "timings": {
                    "prompt_n": 920,
                    "predicted_n": 28,
                    "prompt_ms": 180.0,
                    "predicted_ms": 420.0,
                    "prompt_per_second": 5111.1,
                    "predicted_per_second": 66.7,
                },
            }
            elapsed_ms = 620
        else:
            reply_text = mock_direct_replies.get(
                case.case_id,
                "听你当面这么说，说一点不介意肯定是骗人的，我心里还是有点不是滋味。",
            )
            mock_resp = {
                "choices": [{
                    "finish_reason": "stop",
                    "message": {"role": "assistant", "content": reply_text},
                }],
                "usage": {"prompt_tokens": 900, "completion_tokens": 42},
                "timings": {
                    "prompt_n": 900,
                    "predicted_n": 42,
                    "prompt_ms": 170.0,
                    "predicted_ms": 610.0,
                    "prompt_per_second": 5294.1,
                    "predicted_per_second": 68.8,
                },
            }
            elapsed_ms = 810

        parsed = parse_routing_response(mock_resp)
        return _evaluate_routing_record(case, parsed, elapsed_ms=elapsed_ms)

    # 额外验证正文泄漏检测与畸形参数检测逻辑
    leak_parsed = parse_routing_response({
        "choices": [{
            "finish_reason": "stop",
            "message": {"role": "assistant", "content": '<|call:escalate_to_deepseek{"need_type":"web_search"}|>'},
        }]
    })
    assert leak_parsed["actual_decision"] == "text_tool_leak" and leak_parsed["text_tool_call_leak"]

    case_results = [_run_mock(c) for c in ROUTING_BENCHMARK_CASES]
    obs_results = [_run_mock(c) for c in ROUTING_OBSERVATION_CASES]
    summary = summarize_routing_results(case_results, obs_results)
    assert summary["total_cases"] == 16
    assert summary["expect_direct_total"] == 8
    assert summary["expect_escalate_total"] == 8
    assert summary["overall_accuracy"] == 1.0
    assert summary["need_type_accuracy"] == 1.0

    return {
        "tool_schema": ESCALATE_TOOL_SCHEMA,
        "summary": summary,
        "cases": case_results,
        "observation_cases": obs_results,
    }


def _offline_mock_quality_ab(profiles: dict[str, dict[str, Any]]) -> dict[str, Any]:
    specs = _iter_part2_specs(None)
    sample_replies: dict[str, str] = {
        "S01_unknown_domain_casual#碧琪#t1": "咦？傅里叶变换是什么呀，我听都没听过！听起来好绕口，是你们那边算时间用的什么东西吗？",
        "S02_why_sad_self_awareness#碧琪#t1": "嘿嘿，也不是每分每秒都蹦蹦跳跳的嘛。刚才看大家都各忙各的走开了，心里就突然空了一下。",
        "S03_subtle_expression#紫悦#t1": "开两个小时光画大饼，散会还要顺手给你加活，这哪是什么荣誉称号呀，听着都替你累得慌。",
        "S04_multi_info_attention#碧琪#t1": "刚搬完家还要连着加班也太折腾人了吧！不过小云朵图案的水杯听着好可爱，喝热可可肯定特别配。",
        "S05_different_opinion_partner_ranking#紫悦#t1": "听你当面说自己一路排到后面去了，说一点不介意肯定是骗人的。我现在心里有点不是滋味，先让我消化一下吧。",
        "S06_casual_chat_no_assistant#小呆#t1": "刚睡醒外面又起风，确实一步都不想迈出门。屋里还有没有剩下的饼干或者玛芬先垫垫肚子？",
        "S07_multi_turn_emotion_continuity#紫悦#t1": "昨晚我都把望远镜和星图搬上山坡了，结果你临时陪别人逛夜市连句信都没捎，说不失落是假的。",
        "S07_multi_turn_emotion_continuity#紫悦#t2": "你转移话题倒是挺快的……午饭就随便吃了份干草三明治。昨晚流星雨的事我可还没那么快翻篇。",
        "S07_multi_turn_emotion_continuity#紫悦#t3": "一杯奶茶就想把我哄好呀？哼，气还没全消呢，不过晚上去喝一杯倒是可以，下次爽约我可不饶你。",
        "S09_idiom_and_daily_no_performance#小呆#t1": "哈哈，海报改太多遍确实容易越改越乱，先放一边歇会儿再看说不定就顺眼多啦。突然这么夸我，我脸都要热起来了。",
        "S10_marble_long_rp_action_repetition#玉琪派#t1": "嗯哼……刚把北边那块地的碎石理完，坐下来吹吹风挺舒服的。",
        "S10_marble_long_rp_action_repetition#玉琪派#t2": "（我用双前蹄稳稳捧住杯壁，热气顺着鼻尖往上冒）嗯哼……谢谢，暖烘烘的。",
        "S10_marble_long_rp_action_repetition#玉琪派#t3": "嗯哼……明天下午没别的事，你要去的话，我可以一起去逛逛。",
    }

    direct_by_key: dict[str, dict[str, Any]] = {}
    dual_by_key: dict[str, dict[str, Any]] = {}

    for spec in specs:
        for char_name in spec.characters:
            sys_prompt = build_12b_direct_system_prompt(
                profiles[char_name],
                interaction_mode=spec.interaction_mode,
                scene_state=spec.scene_state,
                relationship_stage=spec.relationship_stage,
                enable_routing_tool=False,
            )
            assert sys_prompt.strip()
            prior_replies: list[str] = []
            for turn_idx, _user_text in enumerate(spec.user_turns, 1):
                key = _turn_key(spec.scenario_id, char_name, turn_idx)
                reply = sample_replies[key]
                diag = evaluate_sample(
                    spec.scenario_id,
                    None,
                    reply,
                    char_name,
                    prior_replies=list(prior_replies),
                    turn_index=turn_idx,
                )
                assert diag["passed"], f"离线参考样本未通过硬门禁：{key} -> {diag['issues']}"
                direct_by_key[key] = {
                    "reply": reply,
                    "elapsed_ms": 950,
                    "gemma_perf": {
                        "prompt_tokens": 860,
                        "completion_tokens": 45,
                        "prompt_per_second": 5200.0,
                        "predicted_per_second": 67.5,
                    },
                    "finish_reason": "stop",
                    "error": None,
                    "auto_diagnostics": diag,
                }
                dual_by_key[key] = {
                    "first_raw_reply": reply,
                    "final_reply": reply,
                    "elapsed_ms": 4800,
                    "gemma_perf": {
                        "prompt_tokens": 1820,
                        "completion_tokens": 48,
                        "prompt_per_second": 4600.0,
                        "predicted_per_second": 62.0,
                    },
                    "error": None,
                    "raw_semantic_packet": {"intent": "offline_fixture"},
                    "auto_diagnostics": diag,
                    "final_diagnostics": diag,
                }
                prior_replies.append(reply)

    report = assemble_part2_report(specs, direct_by_key, dual_by_key, dual_source="offline-fixture")
    assert report["summary"]["total_turns"] == 13, f"Part 2 轮数必须为 13，实际为 {report['summary']['total_turns']}"
    assert report["summary"]["direct"]["hard_gate_passed"] == 13
    assert report["summary"]["dual"]["hard_gate_passed"] == 13
    return report


def run_offline_check(*, part: str, profile_source: str) -> dict[str, Any]:
    _validate_tool_schema(ESCALATE_TOOL_SCHEMA)
    profiles = _load_experiment_profiles(profile_source=profile_source)
    for req_char in ("碧琪", "紫悦", "玉琪派", "小呆"):
        assert req_char in profiles, f"缺少角色档案：{req_char}"
        sanitized = _sanitize_profile_for_expression(str(profiles[req_char].get("full_profile") or ""))
        assert len(sanitized) >= 80, f"清洗后角色档案过短：{req_char}"

    result: dict[str, Any] = {
        "experiment": "12b_direct_vs_dual_ab",
        "mode": "offline-check",
        "part": part,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "gemma_endpoint": DEFAULT_GEMMA_ENDPOINT,
        "gemma_model": DEFAULT_GEMMA_MODEL,
        "gemma_sampling": {
            "temperature": 0.75,
            "top_p": 0.92,
            "top_k": 40,
            "min_p": DEFAULT_MIN_P,
            "repeat_penalty": DEFAULT_REPEAT_PENALTY,
            "enable_thinking": False,
        },
        "profile_source": profile_source,
        "profiles_loaded": _summarize_loaded_profiles(profiles),
        "routing_benchmark": _offline_mock_routing_benchmark(profiles) if part in {"routing", "both"} else None,
        "quality_ab": _offline_mock_quality_ab(profiles) if part in {"quality", "both"} else None,
    }
    return result


# ---------------------------------------------------------------------------
# 7. 角色档案只读加载与报告渲染
# ---------------------------------------------------------------------------

def _load_experiment_profiles(*, profile_source: str = "real") -> dict[str, dict[str, Any]]:
    real_pool = load_real_character_profiles() if profile_source == "real" else None
    out: dict[str, dict[str, Any]] = {}
    for char_name in ("碧琪", "紫悦", "玉琪派", "小呆"):
        out[char_name] = resolve_character_profile(
            char_name,
            profile_source=profile_source,
            real_profiles=real_pool,
        )
    return out


def _summarize_loaded_profiles(profiles: dict[str, dict[str, Any]]) -> dict[str, dict[str, Any]]:
    summary: dict[str, dict[str, Any]] = {}
    for name, entry in profiles.items():
        raw = str(entry.get("full_profile") or "")
        sanitized = _sanitize_profile_for_expression(raw)
        summary[name] = {
            "character_id": entry.get("character_id"),
            "source": entry.get("source"),
            "raw_chars": len(raw),
            "sanitized_chars": len(sanitized),
        }
    return summary


def _fmt_ms(val: Any) -> str:
    if isinstance(val, (int, float)):
        return f"{val:.0f} ms"
    return "n/a"


def _fmt_tps(perf: dict[str, Any] | None) -> str:
    if not isinstance(perf, dict):
        return "n/a"
    p = perf.get("prompt_per_second") or perf.get("avg_prompt_per_second")
    g = perf.get("predicted_per_second") or perf.get("avg_predicted_per_second")
    if p is None and g is None:
        return "n/a"
    return f"P:{p if p is not None else 'n/a'} / G:{g if g is not None else 'n/a'} tok/s"


def _issue_summary_str(diag: dict[str, Any] | None) -> str:
    if not isinstance(diag, dict):
        return "-"
    issues = diag.get("issues") or []
    if not issues:
        return "-"
    return ", ".join(f"{it['code']}({it['severity']})" for it in issues)


def render_markdown_report(report: dict[str, Any]) -> str:
    lines: list[str] = [
        "# 12B 直答 + `escalate_to_deepseek` 工具路由 vs DeepSeek→12B 双模型 A/B 实验报告",
        "",
        f"- **运行模式**: `{report.get('mode')}` | **实验范围 (`--part`)**: `{report.get('part')}`",
        f"- **生成时间 (UTC)**: `{report.get('generated_at')}`",
        f"- **本地模型**: `{report.get('gemma_model')}` (`{report.get('gemma_endpoint')}`)",
        f"- **采样参数**: `{json.dumps(report.get('gemma_sampling'), ensure_ascii=False)}`",
        f"- **角色档案来源 (`{report.get('profile_source')}`)**:",
    ]
    for name, meta in (report.get("profiles_loaded") or {}).items():
        lines.append(
            f"  - {name} (`{meta.get('character_id')}`): `{meta.get('source')}` "
            f"(原长 {meta.get('raw_chars')} 字 → 清洗后 {meta.get('sanitized_chars')} 字)"
        )

    # ---- Part 1 ----
    routing = report.get("routing_benchmark")
    if isinstance(routing, dict):
        rs = routing.get("summary") or {}
        lines.extend([
            "",
            "---",
            "",
            "## Part 1：12B Tool-Calling 路由准确率基准（16 无歧义用例 + 1 观察用例）",
            "",
            f"- **总体路由准确率**: **{rs.get('correct_decisions', 0)}/{rs.get('total_cases', 0)}** (`{rs.get('overall_accuracy', 0.0) * 100:.1f}%`)",
            f"- **直答准确率 (Expect Direct / 8)**: **{rs.get('direct_correct', 0)}/{rs.get('expect_direct_total', 0)}** "
            f"(`{rs.get('direct_accuracy', 0.0) * 100:.1f}%`) | 误升级: `{rs.get('false_escalations') or '无'}`",
            f"- **升级召回率 (Expect Escalate / 8)**: **{rs.get('escalate_correct', 0)}/{rs.get('expect_escalate_total', 0)}** "
            f"(`{rs.get('escalate_accuracy', 0.0) * 100:.1f}%`) | 漏升级: `{rs.get('missed_escalations') or '无'}`",
            f"- **`need_type` 分类准确**: `{rs.get('need_type_matched', 0)}/{rs.get('need_type_checked', 0)}` (`{rs.get('need_type_accuracy', 0.0) * 100:.1f}%`)",
            f"- **llama.cpp `--jinja` 工具调用格式**: 结构化 `tool_calls`=`{rs.get('structured_tool_call_count', 0)}` | "
            f"正文泄漏=`{rs.get('text_tool_call_leak_count', 0)}` | 参数格式异常=`{rs.get('invalid_tool_args_count', 0)}`",
            f"- **直答回复硬门禁**: `{rs.get('direct_reply_hard_gate_passed', 0)}/{rs.get('direct_reply_hard_gate_total', 0)}`",
            f"- **延迟均值**: 全部 `{_fmt_ms(rs.get('avg_elapsed_ms'))}` | 直答 `{_fmt_ms(rs.get('avg_direct_elapsed_ms'))}` | "
            f"升级决策 `{_fmt_ms(rs.get('avg_escalate_elapsed_ms'))}` | 速度 `{_fmt_tps(rs.get('gemma_perf_avg'))}`",
            "",
            "### 1.1 路由总览表（16 个无歧义用例）",
            "",
            "| Case ID | 角色 | 期望 | 实际 | 正确 | `need_type` | `finish_reason` | 耗时 | Gemma 速度 | 备注/直答问题 |",
            "| --- | --- | --- | --- | --- | --- | --- | ---: | --- | --- |",
        ])
        for rec in routing.get("cases") or []:
            ok_str = "PASS" if rec.get("correct") else "FAIL"
            nt_str = rec.get("called_need_type") or "-"
            if rec.get("need_type_match") is False:
                nt_str = f"{nt_str} (期望:{'/'.join(rec.get('expected_need_types') or [])})"
            note = rec.get("error") or _issue_summary_str(rec.get("direct_reply_diagnostics"))
            if rec.get("text_tool_call_leak"):
                note = "TEXT_TOOL_LEAK"
            elif rec.get("invalid_tool_args"):
                note = "INVALID_TOOL_ARGS"
            lines.append(
                f"| `{rec['case_id']}` | {rec['character_name']} | `{rec['expected']}` | `{rec['actual_decision']}` | "
                f"**{ok_str}** | `{nt_str}` | `{rec.get('finish_reason')}` | {_fmt_ms(rec.get('elapsed_ms'))} | "
                f"{_fmt_tps(rec.get('gemma_perf'))} | {note} |"
            )

        obs_list = routing.get("observation_cases") or []
        if obs_list:
            lines.extend([
                "",
                "### 1.2 边界观察用例（不计入 16 题严格准确率）",
                "",
                "| Case ID | 角色 | 实际决策 | `need_type` | `finish_reason` | 耗时 | 备注/直答诊断 |",
                "| --- | --- | --- | --- | --- | ---: | --- |",
            ])
            for rec in obs_list:
                note = rec.get("error") or _issue_summary_str(rec.get("direct_reply_diagnostics"))
                lines.append(
                    f"| `{rec['case_id']}` | {rec['character_name']} | `{rec['actual_decision']}` | "
                    f"`{rec.get('called_need_type') or '-'}` | `{rec.get('finish_reason')}` | "
                    f"{_fmt_ms(rec.get('elapsed_ms'))} | {note} |"
                )

        lines.extend(["", "### 1.3 Part 1 逐条原始输出明细", ""])
        for rec in [*(routing.get("cases") or []), *obs_list]:
            lines.extend([
                f"#### `{rec['case_id']}` — {rec['title']}（{rec['character_name']} | 期望 `{rec['expected']}` → 实际 `{rec['actual_decision']}`）",
                "",
                f"- **用户输入**: {rec['user_message']}",
                f"- **耗时**: `{_fmt_ms(rec.get('elapsed_ms'))}` | **finish_reason**: `{rec.get('finish_reason')}` | **速度**: `{_fmt_tps(rec.get('gemma_perf'))}`",
            ])
            if rec.get("tool_calls"):
                lines.extend([
                    "- **结构化 `tool_calls`**:",
                    "```json",
                    json.dumps(rec["tool_calls"], ensure_ascii=False, indent=2),
                    "```",
                ])
            if rec.get("content"):
                lines.extend([
                    "- **文本输出 (`content`)**:",
                    "```text",
                    rec["content"],
                    "```",
                ])
            if rec.get("direct_reply_diagnostics"):
                d = rec["direct_reply_diagnostics"]
                lines.append(
                    f"- **直答自动诊断**: passed=`{d.get('passed')}` | issues=`{_issue_summary_str(d)}`"
                )
            lines.append("")

    # ---- Part 2 ----
    qab = report.get("quality_ab")
    if isinstance(qab, dict):
        qs = qab.get("summary") or {}
        ds = qs.get("direct") or {}
        us = qs.get("dual") or {}
        comp = qs.get("comparison") or {}
        d_rate = f"({ds['hard_gate_pass_rate'] * 100:.1f}%)" if isinstance(ds.get("hard_gate_pass_rate"), (int, float)) else ""
        u_rate = f"({us['hard_gate_pass_rate'] * 100:.1f}%)" if isinstance(us.get("hard_gate_pass_rate"), (int, float)) else ""
        d_pass_cell = f"**{ds['hard_gate_passed']}/{ds['total_turns']}** {d_rate}".strip() if ds else "n/a"
        u_pass_cell = f"**{us['hard_gate_passed']}/{us['total_turns']}** {u_rate}".strip() if us else "n/a"
        u_final_cell = f"{us['final_hard_gate_passed']}/{us['total_turns']}" if us and "final_hard_gate_passed" in us else "n/a"
        speedup_cell = (
            f"加速 `{comp['latency_speedup_ratio']}x`（省 `{_fmt_ms(comp.get('avg_latency_saved_ms'))}`）"
            if comp.get("latency_speedup_ratio") is not None else "n/a"
        )
        lines.extend([
            "",
            "---",
            "",
            "## Part 2：12B 直答 vs 双模型（DeepSeek → 12B）质量与延迟 A/B（13 轮）",
            "",
            f"- **Dual 基线来源**: `{qab.get('dual_source')}`",
            "",
            "### 2.1 双臂核心指标对比",
            "",
            "| 指标 | Arm Direct（12B 直答） | Arm Dual（DeepSeek → 12B） | 对比/差值 |",
            "| --- | --- | --- | --- |",
            f"| 首次原始硬门禁通过 | {d_pass_cell} | {u_pass_cell} | Δ={comp.get('hard_gate_delta_direct_minus_dual', 'n/a')} |",
            f"| 最终交付硬门禁通过 | (同上) | {u_final_cell} | - |",
            f"| 需人工复核轮次 (`review`) | `{ds.get('review_turns', 'n/a')}` | `{us.get('review_turns', 'n/a')}` | "
            f"Δ={comp.get('review_delta_direct_minus_dual', 'n/a')} |",
            f"| 端到端平均延迟 | **{_fmt_ms(ds.get('avg_elapsed_ms'))}** | **{_fmt_ms(us.get('avg_elapsed_ms'))}** | "
            f"{speedup_cell} |",
            f"| 端到端中位 / P95 延迟 | {_fmt_ms(ds.get('median_elapsed_ms'))} / {_fmt_ms(ds.get('p95_elapsed_ms'))} | "
            f"{_fmt_ms(us.get('median_elapsed_ms'))} / {_fmt_ms(us.get('p95_elapsed_ms'))} | - |",
            f"| 13 轮累计总耗时 | {_fmt_ms(ds.get('total_elapsed_ms'))} | {_fmt_ms(us.get('total_elapsed_ms'))} | - |",
            f"| 本地 Gemma 速度均值 | `{_fmt_tps(ds.get('gemma_perf_avg'))}` | `{_fmt_tps(us.get('gemma_perf_avg'))}` | - |",
            f"| S10 玉琪派动作模板累计 / 动作起手率 | `{ds.get('s10_multi_turn_template_total')}` / `{ds.get('s10_action_opening_ratio')}` | "
            f"`{us.get('s10_multi_turn_template_total')}` / `{us.get('s10_action_opening_ratio')}` | - |",
            "",
            "### 2.2 关键人格与表面维度双臂明细（P01–P13）",
            "",
            "| 维度 | Arm Direct（12B 直答） | Arm Dual（DeepSeek → 12B） |",
            "| --- | --- | --- |",
        ])
        for dim_name, dim_val in (comp.get("key_dimension_check") or {}).items():
            d_txt = json.dumps(dim_val.get("direct"), ensure_ascii=False)
            u_txt = json.dumps(dim_val.get("dual"), ensure_ascii=False)
            lines.append(f"| `{dim_name}` | `{d_txt}` | `{u_txt}` |")

        lines.extend([
            "",
            "### 2.3 全部 13 轮逐轮总览表",
            "",
            "| # | 场景 / 角色 / 轮次 | Direct 门禁 | Direct 耗时 | Direct 问题 | Dual 首次/最终 | Dual 耗时 | Dual 问题 |",
            "| ---: | --- | --- | ---: | --- | --- | ---: | --- |",
        ])
        for idx, t in enumerate(qab.get("turns") or [], 1):
            d_arm = t.get("direct") or {}
            u_arm = t.get("dual") or {}
            d_diag = d_arm.get("auto_diagnostics") or {}
            u_diag = u_arm.get("auto_diagnostics") or {}
            u_fdiag = u_arm.get("final_diagnostics") or u_diag
            d_status = "PASS" if d_diag.get("passed") else ("FAIL" if d_arm else "n/a")
            u_status = (
                f"{'PASS' if u_diag.get('passed') else 'FAIL'}/{'PASS' if u_fdiag.get('passed') else 'FAIL'}"
                if u_arm else "n/a"
            )
            lines.append(
                f"| {idx} | `{t['scenario_id']}` / {t['character_name']} / t{t['turn_index']} | "
                f"**{d_status}** | {_fmt_ms(d_arm.get('elapsed_ms'))} | {_issue_summary_str(d_diag)} | "
                f"**{u_status}** | {_fmt_ms(u_arm.get('elapsed_ms'))} | {_issue_summary_str(u_diag)} |"
            )

        lines.extend(["", "### 2.4 全部 13 轮逐字回复并排对照", ""])
        for idx, t in enumerate(qab.get("turns") or [], 1):
            d_arm = t.get("direct") or {}
            u_arm = t.get("dual") or {}
            d_diag = d_arm.get("auto_diagnostics") or {}
            u_diag = u_arm.get("auto_diagnostics") or {}
            lines.extend([
                f"#### Turn #{idx} — `{t['scenario_id']}` / {t['character_name']} (t{t['turn_index']}, `{t['interaction_mode']}`)",
                "",
                f"- **用户消息**: {t['user_message']}",
                "",
                f"**[Arm Direct — 12B 直答]** | 门禁: `{'PASS' if d_diag.get('passed') else 'FAIL'}` | "
                f"耗时: `{_fmt_ms(d_arm.get('elapsed_ms'))}` | 速度: `{_fmt_tps(d_arm.get('gemma_perf'))}` | "
                f"问题: `{_issue_summary_str(d_diag)}`",
                "```text",
                str(d_arm.get("reply") or ""),
                "```",
                "",
            ])
            if u_arm:
                u_first = str(u_arm.get("first_raw_reply") or "")
                u_final = str(u_arm.get("final_reply") or u_first)
                lines.extend([
                    f"**[Arm Dual — DeepSeek → 12B]** | 首次门禁: `{'PASS' if u_diag.get('passed') else 'FAIL'}` | "
                    f"耗时: `{_fmt_ms(u_arm.get('elapsed_ms'))}` | 速度: `{_fmt_tps(u_arm.get('gemma_perf'))}` | "
                    f"问题: `{_issue_summary_str(u_diag)}`",
                    "```text",
                    u_first,
                    "```",
                ])
                if u_final.strip() != u_first.strip():
                    lines.extend([
                        "*（Dual 最终交付文本）*:",
                        "```text",
                        u_final,
                        "```",
                    ])
                lines.append("")

    return "\n".join(lines) + "\n"


def save_experiment_report(report: dict[str, Any], output_dir: Path) -> tuple[Path, Path]:
    output_dir.mkdir(parents=True, exist_ok=True)
    safe_report = redact_secrets(report)
    json_path = output_dir / "results.json"
    md_path = output_dir / "report.md"
    json_path.write_text(json.dumps(safe_report, ensure_ascii=False, indent=2), encoding="utf-8")
    md_path.write_text(render_markdown_report(safe_report), encoding="utf-8")
    return json_path, md_path


# ---------------------------------------------------------------------------
# 8. CLI 入口
# ---------------------------------------------------------------------------

def _default_output_dir() -> Path:
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    return DEFAULT_OUTPUT_ROOT / f"12b-direct-vs-dual-{stamp}"


def build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="12B 直答 + escalate_to_deepseek 工具路由 vs DeepSeek→12B 双模型 A/B 实验脚本"
    )
    parser.add_argument(
        "--offline-check",
        action="store_true",
        help="执行完全离线自检（不调用端口 18797 或 DeepSeek，校验导入、真实档案只读加载、工具 schema、夹具与报告生成）。",
    )
    parser.add_argument(
        "--part",
        choices=("routing", "quality", "both"),
        default="both",
        help="实验部分：routing（Part 1 路由基准）、quality（Part 2 13 轮质量/延迟 A/B）或 both（默认）。",
    )
    parser.add_argument(
        "--gemma-endpoint",
        type=str,
        default=DEFAULT_GEMMA_ENDPOINT,
        help=f"本地 Gemma 4 12B /v1/chat/completions 地址（默认 {DEFAULT_GEMMA_ENDPOINT}）。",
    )
    parser.add_argument(
        "--gemma-model",
        type=str,
        default=DEFAULT_GEMMA_MODEL,
        help=f"本地 Gemma 模型名（默认 {DEFAULT_GEMMA_MODEL}）。",
    )
    parser.add_argument(
        "--model-id",
        type=str,
        default="",
        help="Dual 臂认知层模型 ID（默认使用 model_config.json 的 active_model）。",
    )
    parser.add_argument(
        "--dual-baseline",
        type=str,
        default="",
        help="可选：已有 run_personality_ab_eval.py results.json 路径，直接作为 Part 2 Dual 臂基线对比。",
    )
    parser.add_argument(
        "--baseline-sample-index",
        type=int,
        default=1,
        help="从 --dual-baseline 中读取哪个 sample_index（默认 1）。",
    )
    parser.add_argument(
        "--skip-dual",
        action="store_true",
        help="Part 2 仅运行 Arm Direct（跳过 Dual 臂）。",
    )
    parser.add_argument(
        "--scenarios",
        type=str,
        default="",
        help="可选逗号分隔的 Part 2 场景 ID 覆盖列表（默认 9 个核心场景共 13 轮）。",
    )
    parser.add_argument(
        "--profile-source",
        choices=("real", "fixture"),
        default="real",
        help="角色档案来源：real（默认，只读加载官方生产档案）或 fixture。",
    )
    parser.add_argument(
        "--temperature",
        type=float,
        default=0.75,
        help="本地 Gemma 4 12B temperature（默认 0.75）。",
    )
    parser.add_argument(
        "--min-p",
        type=str,
        default=str(DEFAULT_MIN_P),
        help="本地 Gemma min_p（默认 0.05，传 none 省略）。",
    )
    parser.add_argument(
        "--repeat-penalty",
        type=str,
        default="none",
        help="本地 Gemma repeat_penalty（默认 none 即不传，保持与生产一致）。",
    )
    parser.add_argument(
        "--timeout",
        type=float,
        default=120.0,
        help="单次本地模型 HTTP 请求超时秒数（默认 120）。",
    )
    parser.add_argument(
        "--output-dir",
        type=str,
        default="",
        help="报告落盘目录，默认 p:\\PonyChat\\var\\test_results\\12b-direct-vs-dual-<timestamp>。",
    )
    return parser


async def _run_live(args: argparse.Namespace) -> dict[str, Any]:
    _validate_tool_schema(ESCALATE_TOOL_SCHEMA)
    profiles = _load_experiment_profiles(profile_source=args.profile_source)
    min_p_override = _parse_optional_float(args.min_p)
    repeat_penalty_override = _parse_optional_float(args.repeat_penalty)
    eff_min_p = min_p_override[1] if min_p_override[0] else DEFAULT_MIN_P
    eff_repeat = repeat_penalty_override[1] if repeat_penalty_override[0] else DEFAULT_REPEAT_PENALTY
    scenario_filter = [item.strip() for item in args.scenarios.split(",") if item.strip()] or None

    routing_result = None
    if args.part in {"routing", "both"}:
        routing_result = await run_part1_routing_live(
            profiles=profiles,
            gemma_endpoint=args.gemma_endpoint,
            gemma_model=args.gemma_model,
            temperature=args.temperature,
            min_p=eff_min_p,
            repeat_penalty=eff_repeat,
            timeout_seconds=args.timeout,
        )

    quality_result = None
    if args.part in {"quality", "both"}:
        quality_result = await run_part2_quality_live(
            scenario_ids=scenario_filter,
            profiles=profiles,
            profile_source=args.profile_source,
            gemma_endpoint=args.gemma_endpoint,
            gemma_model=args.gemma_model,
            model_id=args.model_id or None,
            temperature=args.temperature,
            min_p_override=min_p_override,
            repeat_penalty_override=repeat_penalty_override,
            timeout_seconds=args.timeout,
            dual_baseline_path=Path(args.dual_baseline) if args.dual_baseline else None,
            baseline_sample_index=max(1, args.baseline_sample_index),
            skip_dual=bool(args.skip_dual),
        )

    return {
        "experiment": "12b_direct_vs_dual_ab",
        "mode": "live",
        "part": args.part,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "gemma_endpoint": args.gemma_endpoint,
        "gemma_model": args.gemma_model,
        "gemma_sampling": {
            "temperature": args.temperature,
            "top_p": 0.92,
            "top_k": 40,
            "min_p": eff_min_p,
            "repeat_penalty": eff_repeat,
            "enable_thinking": False,
        },
        "profile_source": args.profile_source,
        "profiles_loaded": _summarize_loaded_profiles(profiles),
        "routing_benchmark": routing_result,
        "quality_ab": quality_result,
    }


def main(argv: list[str] | None = None) -> int:
    parser = build_arg_parser()
    args = parser.parse_args(argv)
    output_dir = Path(args.output_dir) if args.output_dir else _default_output_dir()

    if args.offline_check:
        report = run_offline_check(part=args.part, profile_source=args.profile_source)
    else:
        report = asyncio.run(_run_live(args))

    json_path, md_path = save_experiment_report(report, output_dir)

    print(f"[12b-direct-vs-dual] mode={report['mode']} part={report['part']} profile_source={report['profile_source']}")
    if isinstance(report.get("routing_benchmark"), dict):
        rs = report["routing_benchmark"]["summary"]
        print(
            f"[12b-direct-vs-dual] Part1 Routing: {rs['correct_decisions']}/{rs['total_cases']} "
            f"({rs['overall_accuracy']*100:.1f}%) | direct={rs['direct_correct']}/{rs['expect_direct_total']} "
            f"| escalate={rs['escalate_correct']}/{rs['expect_escalate_total']} "
            f"| need_type={rs['need_type_matched']}/{rs['need_type_checked']} "
            f"| leaks={rs['text_tool_call_leak_count']}"
        )
    if isinstance(report.get("quality_ab"), dict):
        qs = report["quality_ab"]["summary"]
        ds = qs.get("direct") or {}
        us = qs.get("dual") or {}
        comp = qs.get("comparison") or {}
        print(
            f"[12b-direct-vs-dual] Part2 Quality ({qs['total_turns']} turns): "
            f"Direct={ds.get('hard_gate_passed')}/{ds.get('total_turns')} (avg {_fmt_ms(ds.get('avg_elapsed_ms'))}) | "
            f"Dual={us.get('hard_gate_passed', 'n/a')}/{us.get('total_turns', 'n/a')} (avg {_fmt_ms(us.get('avg_elapsed_ms'))}) | "
            f"speedup={comp.get('latency_speedup_ratio', 'n/a')}x"
        )
    print(f"[12b-direct-vs-dual] JSON: {json_path}")
    print(f"[12b-direct-vs-dual] Markdown: {md_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
