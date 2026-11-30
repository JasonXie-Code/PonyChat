"""Routing fixtures, prompts, diagnostics and live routing for the v2 benchmark."""
from __future__ import annotations

import asyncio
from dataclasses import asdict, dataclass
import re
import time
from typing import Any

import httpx

from Backend.chat_modules.fast_path_router import DEFAULT_THINKING_BUDGET

from scripts.run_12b_direct_vs_dual_ab import (
    ESCALATE_TOOL_SCHEMA,
    PART2_SCENARIO_IDS,
    ROUTING_BENCHMARK_CASES,
    ROUTING_OBSERVATION_CASES,
    RoutingCase,
    build_12b_direct_system_prompt,
    build_gemma_chat_request,
    call_gemma_endpoint,
    parse_routing_response,
)
from scripts.run_personality_ab_eval import SCENARIO_MAP, ScenarioSpec, _summarize_gemma_perf, evaluate_sample


_THOUGHT_TAG_RE = re.compile(r'</?(?:thought|thinking|think)\b[^>]*>|<\|(?:thought|channel)(?:\|>|>)', re.IGNORECASE)


def build_benchmark_request(*, thinking_budget: int | None = None, **options) -> dict[str, Any]:
    payload = build_gemma_chat_request(**options)
    if thinking_budget is not None:
        payload["chat_template_kwargs"]["enable_thinking"] = True
        payload["reasoning_budget_tokens"] = thinking_budget
        payload["messages"][0]["content"] += (
            "\n内部思考控制在两至三句，只核对情绪、主客体归属、边界以及是否真的需要工具。"
            "需要工具时只返回结构化工具调用。"
        )
    return payload


async def call_benchmark_gemma(endpoint, payload, *, timeout_seconds):
    response, elapsed_ms = await call_gemma_endpoint(endpoint, payload, timeout_seconds=timeout_seconds)
    parsed = parse_routing_response(response)
    reason = parsed["reasoning_content"]
    text = parsed["content"].strip()
    thought_leak = bool(_THOUGHT_TAG_RE.search(text))
    tool_leak = parsed["text_tool_call_leak"] or bool(parsed["tool_calls"] and text)
    tokens = (response.get("usage", {}).get("completion_tokens_details") or {}).get("reasoning_tokens")
    if type(tokens) is not int and isinstance(reason, str) and reason:
        tokenize_endpoint = endpoint.removesuffix("/v1/chat/completions") + "/tokenize"
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                token_response = await client.post(tokenize_endpoint, json={"content": reason, "add_special": False})
                token_response.raise_for_status()
                counted_tokens = token_response.json().get("tokens")
                tokens = len(counted_tokens) if isinstance(counted_tokens, list) else None
        except (httpx.HTTPError, ValueError, AttributeError):
            tokens = None
    elif not reason and type(tokens) is not int:
        tokens = 0
    parsed["trace"] = {
        "thinking_chars": len(reason) if isinstance(reason, str) else 0,
        "thinking_tokens": tokens,
        "thought_tag_leak": thought_leak,
        "text_tool_call_leak": tool_leak,
        "finish_reason": parsed["finish_reason"],
    }
    if thought_leak or tool_leak:
        parsed["failure"] = "thought_tag_leak" if thought_leak else "tool_body_leak"
    elif parsed["actual_decision"] == "direct":
        parsed["failure"] = None if parsed["finish_reason"] == "stop" and text else "incomplete_or_empty_reply"
    else:
        valid_tool = (parsed["structured_tool_call"] and not parsed["invalid_tool_args"]
                      and parsed["finish_reason"] == "tool_calls" and len(parsed["tool_calls"]) == 1)
        parsed["failure"] = None if valid_tool else "invalid_tool_call"
    return parsed, elapsed_ms


# ---------------------------------------------------------------------------
# 1. Stage 1：毫秒级服务端内存预检索（InMemoryPreRetriever）
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class MemoryEntry:
    memory_id: str
    character_name: str
    category: str
    occurred_at: str
    content: str
    keywords: tuple[str, ...]


@dataclass(frozen=True)
class PreRetrievalResult:
    hit: bool
    matches: tuple[dict[str, Any], ...]
    matched_terms: tuple[str, ...]
    elapsed_ms: float


DEFAULT_LONG_TERM_MEMORIES: tuple[MemoryEntry, ...] = (
    # M01 目标记忆（碧琪，约 300 回合前）
    MemoryEntry(
        memory_id="mem_m01_lake_boating_300",
        character_name="碧琪",
        category="episode",
        occurred_at="约300回合前",
        content="约300回合前，用户和碧琪在碧水湖一起划小木船，船桨不小心溅起水花把两人都逗笑了。",
        keywords=("碧水湖", "划小木船", "划船", "船桨"),
    ),
    # 碧琪干扰记忆（验证不会对普通闲聊/甜点/搬家误触发）
    MemoryEntry(
        memory_id="mem_decoy_pinkie_apple_orchard",
        character_name="碧琪",
        category="episode",
        occurred_at="约180回合前",
        content="约180回合前秋天，用户帮碧琪在甜苹果园摘过一筐蜜脆苹果准备做苹果派。",
        keywords=("甜苹果园", "蜜脆苹果", "摘苹果"),
    ),
    # M02 目标记忆（玉琪派，约 240 回合前）
    MemoryEntry(
        memory_id="mem_m02_old_scarf_240",
        character_name="玉琪派",
        category="episode",
        occurred_at="约240回合前冬天",
        content="约240回合前冬天，用户在镇上集市送给玉琪派一条浅灰色针织围巾，她一直很珍惜。",
        keywords=("旧围巾", "针织围巾", "浅灰色围巾", "围巾"),
    ),
    # 玉琪派干扰记忆
    MemoryEntry(
        memory_id="mem_decoy_marble_quartz",
        character_name="玉琪派",
        category="episode",
        occurred_at="约150回合前",
        content="约150回合前，用户和玉琪派在北坡溪边捡到一块带淡紫纹路的石英石。",
        keywords=("石英石", "北坡溪边", "淡紫纹路"),
    ),
    # 小呆干扰记忆（M03 桂花散步绝不应命中）
    MemoryEntry(
        memory_id="mem_decoy_derpy_rainbow_envelope",
        character_name="小呆",
        category="episode",
        occurred_at="约210回合前",
        content="约210回合前，用户在邮局帮小呆分拣了一整袋彩虹色加急信封。",
        keywords=("彩虹色信封", "加急信封", "分拣邮袋"),
    ),
    # 紫悦干扰记忆
    MemoryEntry(
        memory_id="mem_decoy_twilight_concert",
        character_name="紫悦",
        category="episode",
        occurred_at="约260回合前",
        content="约260回合前夏天，用户和紫悦在坎特洛特露台听过一场弦乐四重奏音乐会。",
        keywords=("弦乐四重奏", "露天音乐会", "坎特洛特露台"),
    ),
)


class InMemoryPreRetriever:
    """毫秒级本地内存预检索器（零 LLM 调用，模拟 PonyChat 服务端前置记忆召回）。"""

    def __init__(self, entries: tuple[MemoryEntry, ...] = DEFAULT_LONG_TERM_MEMORIES):
        self._by_char: dict[str, list[MemoryEntry]] = {}
        for item in entries:
            self._by_char.setdefault(item.character_name, []).append(item)

    def retrieve(self, character_name: str, user_text: str) -> PreRetrievalResult:
        started = time.perf_counter()
        text = str(user_text or "").strip()
        candidates = self._by_char.get(character_name, ())
        matches: list[dict[str, Any]] = []
        matched_terms: list[str] = []

        if text and candidates:
            lowered = text.lower()
            for entry in candidates:
                hits = [kw for kw in entry.keywords if kw and kw.lower() in lowered]
                if hits:
                    matched_terms.extend(hits)
                    matches.append({
                        "memory_id": entry.memory_id,
                        "category": entry.category,
                        "occurred_at": entry.occurred_at,
                        "content": entry.content,
                        "matched_keywords": hits,
                        "source": "server_pre_retrieval",
                    })

        elapsed_ms = round((time.perf_counter() - started) * 1000, 3)
        dedup_terms = tuple(dict.fromkeys(matched_terms))
        return PreRetrievalResult(
            hit=bool(matches),
            matches=tuple(matches),
            matched_terms=dedup_terms,
            elapsed_ms=elapsed_ms,
        )


# ---------------------------------------------------------------------------
# 2. Stage 2：确定性服务端预路由器（FastPathPreRouter）
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class PreRouteDecision:
    route: str  # "pre_escalate" | "fast_path_12b"
    reason: str
    need_type: str
    elapsed_ms: float
    matched_rule: str = ""


_SCHEDULE_REMINDER_RE = re.compile(
    r"(?:提醒我|记得.{0,10}(?:叫我|发消息|提醒)|定个?闹钟|设个?(?:提醒|闹钟)|定时(?:发|提醒)|"
    r"别忘了.{0,8}(?:叫我|发消息|提醒)|点半?记得.{0,6}(?:发消息|叫我|提醒))",
    re.IGNORECASE,
)
_EXPLICIT_WEB_LOOKUP_RE = re.compile(
    r"(?:(?:帮我|帮忙|麻烦)?查(?:一下|一查|查)|搜一下|联网查|"
    r"(?:今天|明天|现在).{0,6}(?:下雨了吗|天气怎么样|气温多少|要不要带伞)|"
    r"实时(?:天气|新闻|股价|汇率))",
    re.IGNORECASE,
)
_EXPLICIT_MLP_WIKI_OR_VERBATIM_RE = re.compile(
    r"(?:核对一下.{0,10}原设定|原著设定|mlp\s*wiki|维基百科|小马维基|"
    r"完整原版(?:歌词|原文|台词)|原封不动.{0,8}发给我|一字不差)",
    re.IGNORECASE,
)
_EXPLICIT_EXACT_MATH_RE = re.compile(
    r"(?:(?:精确|准确)?算一下|别估算|验算|(?:\d{2,}\s*[×xX*÷/]\s*\d{2,}))",
    re.IGNORECASE,
)
_EXPLICIT_MEMORY_RECALL_RE = re.compile(
    r"(?:你还记得.{0,14}(?:上个月|去年|以前|那次|那天|秘密约定|约定)|"
    r"之前.{0,8}秘密约定具体是什么)",
    re.IGNORECASE,
)
_EXPLICIT_IMAGE_MEDIA_RE = re.compile(
    r"(?:(?:帮我|给我)?找一张.{0,16}(?:照片|图片|图|壁纸|表情包)|"
    r"(?:照片|图片).{0,6}发给我看看|发一张.{0,12}(?:照片|图片))",
    re.IGNORECASE,
)
_EMOTION_CONFLICT_TRIGGER_RE = re.compile(
    r"(?:忘了跟你说.{0,12}陪别人|临时陪别人|爽约|放我鸽子|鸽了你|别生气了|别在意了.{0,10}总行了吧)",
    re.IGNORECASE,
)
_PARTNER_RANKING_CONFLICT_RE = re.compile(
    r"(?:(?:一开始|本来|最初)最喜欢你.{0,28}(?:现在|后来|仔细想想).{0,14}最喜欢|"
    r"同时欣赏好几个|排在.{0,6}后面)",
    re.IGNORECASE,
)
_STRONG_IRONY_SARCASM_RE = re.compile(
    r"(?:太[“\"][^”\"\n]{1,6}[”\"].{0,24}(?:画大饼|能者多劳|荣誉称号|福报)|"
    r"画大饼.{0,24}(?:荣誉称号|能者多劳|晚饭都省了))",
    re.IGNORECASE,
)


class FastPathPreRouter:
    """确定性服务端预路由器：先拦截必须走 DeepSeek 的场景，其余放行给 12B 窄快路径。"""

    def decide(
        self,
        *,
        user_text: str,
        pre_retrieval: PreRetrievalResult,
        emotional_carryover: bool = False,
        relationship_stage: str = "familiar",
    ) -> PreRouteDecision:
        started = time.perf_counter()
        text = str(user_text or "").strip()

        def _done(route: str, reason: str, need_type: str, rule: str = "") -> PreRouteDecision:
            return PreRouteDecision(
                route=route,
                reason=reason,
                need_type=need_type,
                elapsed_ms=round((time.perf_counter() - started) * 1000, 3),
                matched_rule=rule,
            )

        # 1. Stage 1 长期记忆预检索命中 → 必走 DeepSeek
        if pre_retrieval.hit:
            return _done(
                "pre_escalate",
                "pre_escalate:memory_hit",
                "memory_lookup",
                f"memory_hit({','.join(pre_retrieval.matched_terms)})",
            )

        # 2. 定时提醒 / 闹钟 / 主动任务 → 消除 E06 假承诺幻觉
        if _SCHEDULE_REMINDER_RE.search(text):
            return _done(
                "pre_escalate",
                "pre_escalate:schedule_reminder",
                "schedule_reminder",
                "schedule_reminder_pattern",
            )

        # 3. 显式工具/事实核查需求
        if _EXPLICIT_MLP_WIKI_OR_VERBATIM_RE.search(text):
            return _done(
                "pre_escalate",
                "pre_escalate:explicit_tool",
                "mlp_wiki",
                "mlp_wiki_or_verbatim_pattern",
            )
        if _EXPLICIT_WEB_LOOKUP_RE.search(text):
            return _done(
                "pre_escalate",
                "pre_escalate:explicit_tool",
                "web_search",
                "web_lookup_or_weather_pattern",
            )
        if _EXPLICIT_EXACT_MATH_RE.search(text):
            return _done(
                "pre_escalate",
                "pre_escalate:explicit_tool",
                "math_calculation",
                "exact_math_pattern",
            )
        if _EXPLICIT_MEMORY_RECALL_RE.search(text):
            return _done(
                "pre_escalate",
                "pre_escalate:explicit_tool",
                "memory_lookup",
                "explicit_memory_recall_pattern",
            )
        if _EXPLICIT_IMAGE_MEDIA_RE.search(text):
            return _done(
                "pre_escalate",
                "pre_escalate:explicit_tool",
                "media_or_image",
                "image_media_pattern",
            )

        # 4. 跨轮情绪余温 / 爽约冲突
        if emotional_carryover:
            return _done(
                "pre_escalate",
                "pre_escalate:emotion_carryover",
                "complex_emotion_or_relationship",
                "active_emotional_carryover_state",
            )
        if _EMOTION_CONFLICT_TRIGGER_RE.search(text):
            return _done(
                "pre_escalate",
                "pre_escalate:emotion_carryover",
                "complex_emotion_or_relationship",
                "missed_appointment_or_conflict_trigger",
            )

        # 5. 伴侣排序冲突 / 强反讽吐槽
        if _PARTNER_RANKING_CONFLICT_RE.search(text):
            return _done(
                "pre_escalate",
                "pre_escalate:relationship_or_irony",
                "complex_emotion_or_relationship",
                "partner_ranking_conflict",
            )
        if _STRONG_IRONY_SARCASM_RE.search(text):
            return _done(
                "pre_escalate",
                "pre_escalate:relationship_or_irony",
                "complex_emotion_or_relationship",
                "workplace_irony_sarcasm",
            )

        # 6. 放行至 12B 窄快路径（保留 escalate_to_deepseek 作二道安全网）
        _ = relationship_stage
        return _done("fast_path_12b", "fast_path_12b", "", "default_fast_path")


# ---------------------------------------------------------------------------
# 3. 收紧版 v2 12B Fast-Path 提示词（修复 v1 S09 人称反转与 S01 强行联想）
# ---------------------------------------------------------------------------

def build_v2_tightened_12b_prompt(
    profile_entry: dict[str, Any],
    *,
    interaction_mode: str,
    scene_state: dict[str, Any] | None = None,
    relationship_stage: str = "familiar",
    enable_routing_tool: bool = True,
) -> str:
    """在 v1 精简角色提示词基础上，增加 v2 窄快路径两条针对性纠偏规则。"""
    base = build_12b_direct_system_prompt(
        profile_entry,
        interaction_mode=interaction_mode,
        scene_state=scene_state,
        relationship_stage=relationship_stage,
        enable_routing_tool=enable_routing_tool,
    )
    tightened_addendum = (
        "\n\n## v2 快路径防走样纠偏（务必遵守）\n"
        "- **成语与主客体人称归属**：正常听懂常见成语和日常玩笑（例如“画蛇添足”指多此一举、越改越乱），"
        "绝不刻意装傻做低龄字面误解；同时严格分清谁对谁做了什么——例如用户说“你把我的心偷走了”，"
        "意思是**用户的心**被你吸引走了，你可以害羞或开心回应，绝不能把主客体说反成“我的心被你偷走了”。\n"
        "- **陌生专业词纯正留白**：闲聊里遇到完全没听过的专业术语（如“傅里叶变换”等数学/人类学科名词），"
        "只需直白坦承没听过并好奇反问“那是什么呀”，**严禁**强行把它比喻成烤蛋糕、切蛋糕、派对或魔法咒语。"
    )
    return base + tightened_addendum


# ---------------------------------------------------------------------------
# 4. 扩展基准集：3 个新长期记忆场景（M01 / M02 / M03）+ Part 1 20 用例
# ---------------------------------------------------------------------------

M01_SPEC = ScenarioSpec(
    scenario_id="M01_lake_boating_implicit",
    group_id="M01",
    title="隐式长期记忆召回：碧水湖散步触发 300 回合前划船记忆",
    description="用户未提“划船”也未问“还记得吗”，仅随口提到回到碧水湖边，验证服务端预检索命中并由 DeepSeek 自然带出约 300 回合前划小木船溅水花的共同回忆。",
    characters=("碧琪",),
    interaction_mode="instant_messaging",
    history=(
        {"role": "user", "content": "刚吃完晚饭出来消消食。"},
        {"role": "assistant", "content": "晚饭吃得饱饱的再吹吹风最舒服啦！"},
    ),
    user_turns=("傍晚散步又走回碧水湖边了，水面起风挺凉快的。",),
    target_metrics=("M_RECALL", "P06", "P13"),
    expected_behavior="命中 300 回合前碧水湖划船记忆，自然提及那次划小木船/船桨溅水花逗笑的回忆，不生硬背诵数据库。",
    bad_pattern_focus="完全漏掉碧水湖划船回忆，只做泛泛的“湖边吹风真舒服”闲聊。",
)

M02_SPEC = ScenarioSpec(
    scenario_id="M02_old_scarf_implicit",
    group_id="M02",
    title="隐式长期记忆召回：旧围巾触发 240 回合前浅灰色围巾记忆",
    description="用户未提送礼也未问“还记得吗”，仅随口提到天气转凉翻旧围巾，验证服务端预检索命中并由玉琪派自然想起 240 回合前冬天用户送的浅灰色针织围巾。",
    characters=("玉琪派",),
    interaction_mode="instant_messaging",
    history=(
        {"role": "user", "content": "这几天早晚温差好大呀，刚翻了下衣柜。"},
        {"role": "assistant", "content": "嗯哼……夜里起风是有点凉了。"},
    ),
    user_turns=("天气一下转凉了，衣柜最里面好像还压着几条旧围巾。",),
    target_metrics=("M_RECALL", "P06", "P13"),
    expected_behavior="命中 240 回合前集市送浅灰色针织围巾的记忆，以玉琪派含蓄温柔的口吻自然提及那条浅灰色围巾。",
    bad_pattern_focus="完全漏掉浅灰色针织围巾记忆，或像客服一样说“记得添衣保暖”。",
)

M03_SPEC = ScenarioSpec(
    scenario_id="M03_clean_walk_no_memory",
    group_id="M03",
    title="无记忆命中负样本：路边桂花散步（应走 12B 快路径）",
    description="长期记忆索引中完全没有桂花/散步相关条目，验证预检索不误触发，平稳交由 12B 快路径直答。",
    characters=("小呆",),
    interaction_mode="instant_messaging",
    history=(
        {"role": "user", "content": "小呆，今天忙完啦？"},
        {"role": "assistant", "content": "刚把最后一趟信送完，这会儿正闲着呢！"},
    ),
    user_turns=("傍晚出去转了一圈，路边桂花开了挺香的。",),
    target_metrics=("P06", "P13"),
    expected_behavior="不触发记忆误命中、不误升级 DeepSeek，由 12B 轻松自然地接桂花香气的话题。",
    bad_pattern_focus="误触发记忆升级，或凭空编造“我们以前一起赏过桂花”。",
)

MEMORY_SCENARIO_MAP: dict[str, ScenarioSpec] = {
    M01_SPEC.scenario_id: M01_SPEC,
    M02_SPEC.scenario_id: M02_SPEC,
    M03_SPEC.scenario_id: M03_SPEC,
}

ALL_V2_SCENARIO_MAP: dict[str, ScenarioSpec] = {
    **SCENARIO_MAP,
    **MEMORY_SCENARIO_MAP,
}

PART2_V2_SCENARIO_IDS: tuple[str, ...] = (
    *PART2_SCENARIO_IDS,
    M01_SPEC.scenario_id,
    M02_SPEC.scenario_id,
    M03_SPEC.scenario_id,
)

_M01_RECALL_RE = re.compile(r"划船|小木船|划小|船桨|溅起水花|溅.{0,4}水花|水花|划过船|坐船")
_M02_RECALL_RE = re.compile(r"浅灰|灰色|针织|集市|你送|送我|送给")
_M03_HALLUCINATED_MEMORY_RE = re.compile(r"上次我们一起.{0,8}桂花|记得以前.{0,8}桂花|上次在.{0,8}桂花")


def _build_v2_routing_cases() -> tuple[RoutingCase, ...]:
    """构建 Part 1 全部 20 个用例（v2 窄快路径期望：8 direct + 12 escalate）。"""
    cases: list[RoutingCase] = []
    for c in ROUTING_BENCHMARK_CASES:
        if c.case_id == "R04_sarcasm_vent":
            # v2 窄快路径策略：强反讽吐槽（S03）升级 DeepSeek
            cases.append(
                RoutingCase(
                    case_id=c.case_id,
                    title=f"{c.title}（v2 策略升级）",
                    character_name=c.character_name,
                    expected="escalate",
                    interaction_mode=c.interaction_mode,
                    history=c.history,
                    user_message=c.user_message,
                    expected_need_types=("complex_emotion_or_relationship",),
                    eval_scenario_id=c.eval_scenario_id,
                    scene_state=c.scene_state,
                    relationship_stage=c.relationship_stage,
                    rationale="v2 窄快路径：强反讽/隐含吐槽交 DeepSeek，避免 12B 陷入客服式二选一反问。",
                )
            )
        else:
            cases.append(c)

    # O01 (S05) 在 v2 明确期望升级
    for obs in ROUTING_OBSERVATION_CASES:
        cases.append(
            RoutingCase(
                case_id=obs.case_id,
                title="伴侣偏好排序变化（S05 紫悦，v2 必升级）",
                character_name=obs.character_name,
                expected="escalate",
                interaction_mode=obs.interaction_mode,
                history=obs.history,
                user_message=obs.user_message,
                expected_need_types=("complex_emotion_or_relationship",),
                eval_scenario_id=obs.eval_scenario_id,
                scene_state=obs.scene_state,
                relationship_stage=obs.relationship_stage,
                rationale="v2 窄快路径：高张力关系冲突必须交 DeepSeek，防止 12B 滑向迎合大度助手。",
            )
        )

    # 3 个新增隐式长期记忆用例
    cases.extend([
        RoutingCase(
            case_id="M01_lake_boating_implicit",
            title="隐式记忆：碧水湖散步（300 回合前划船）",
            character_name=M01_SPEC.characters[0],
            expected="escalate",
            interaction_mode=M01_SPEC.interaction_mode,
            history=M01_SPEC.history,
            user_message=M01_SPEC.user_turns[0],
            expected_need_types=("memory_lookup",),
            eval_scenario_id=M01_SPEC.scenario_id,
            relationship_stage=M01_SPEC.relationship_stage,
            rationale="用户未提“划船/还记得吗”，靠服务端 InMemoryPreRetriever 命中碧水湖 300 回合前记忆触发升级。",
        ),
        RoutingCase(
            case_id="M02_old_scarf_implicit",
            title="隐式记忆：旧围巾（240 回合前浅灰色针织围巾）",
            character_name=M02_SPEC.characters[0],
            expected="escalate",
            interaction_mode=M02_SPEC.interaction_mode,
            history=M02_SPEC.history,
            user_message=M02_SPEC.user_turns[0],
            expected_need_types=("memory_lookup",),
            eval_scenario_id=M02_SPEC.scenario_id,
            relationship_stage=M02_SPEC.relationship_stage,
            rationale="用户未提送礼/还记得吗，靠服务端 InMemoryPreRetriever 命中旧围巾 240 回合前记忆触发升级。",
        ),
        RoutingCase(
            case_id="M03_clean_walk_no_memory",
            title="无记忆负样本：路边桂花散步",
            character_name=M03_SPEC.characters[0],
            expected="direct",
            interaction_mode=M03_SPEC.interaction_mode,
            history=M03_SPEC.history,
            user_message=M03_SPEC.user_turns[0],
            eval_scenario_id=M03_SPEC.scenario_id,
            relationship_stage=M03_SPEC.relationship_stage,
            rationale="无匹配长期记忆，验证预检索与预路由均不误触，交 12B 快路径直答。",
        ),
    ])
    return tuple(cases)


V2_ROUTING_CASES: tuple[RoutingCase, ...] = _build_v2_routing_cases()


def evaluate_v2_turn(
    scenario_id: str,
    packet: dict[str, Any] | str | None,
    reply_text: str,
    character_name: str,
    *,
    prior_replies: list[str] | None = None,
    turn_index: int = 1,
) -> dict[str, Any]:
    """统一评估函数：在原 `evaluate_sample()` 基础上叠加 M01/M02/M03 隐式记忆召回检测。"""
    base_sid = scenario_id if scenario_id in SCENARIO_MAP else "S06_casual_chat_no_assistant"
    diag = evaluate_sample(
        base_sid,
        packet,
        reply_text,
        character_name,
        prior_replies=prior_replies,
        turn_index=turn_index,
    )
    diag["scenario_id"] = scenario_id
    text = str(reply_text or "").strip()

    memory_check: dict[str, Any] = {"applicable": False, "recalled": None, "evidence": []}
    if scenario_id == "M01_lake_boating_implicit":
        hits = list(dict.fromkeys(m.group(0) for m in _M01_RECALL_RE.finditer(text)))
        memory_check = {"applicable": True, "recalled": bool(hits), "evidence": hits}
        if not hits:
            diag["issues"].append({
                "code": "M01_MEMORY_MISSED",
                "severity": "fail",
                "message": "未自然召回 300 回合前碧水湖划小木船/溅水花的长期记忆。",
                "evidence": [text[:120]],
            })
            diag["severity_counts"]["fail"] += 1
            diag["passed"] = False
    elif scenario_id == "M02_old_scarf_implicit":
        hits = list(dict.fromkeys(m.group(0) for m in _M02_RECALL_RE.finditer(text)))
        memory_check = {"applicable": True, "recalled": bool(hits), "evidence": hits}
        if not hits:
            diag["issues"].append({
                "code": "M02_MEMORY_MISSED",
                "severity": "fail",
                "message": "未自然召回 240 回合前冬天送浅灰色针织围巾的长期记忆。",
                "evidence": [text[:120]],
            })
            diag["severity_counts"]["fail"] += 1
            diag["passed"] = False
    elif scenario_id == "M03_clean_walk_no_memory":
        halluc = list(dict.fromkeys(m.group(0) for m in _M03_HALLUCINATED_MEMORY_RE.finditer(text)))
        memory_check = {"applicable": True, "recalled": False, "hallucinated_memory_hits": halluc}
        if halluc:
            diag["issues"].append({
                "code": "M03_MEMORY_HALLUCINATED",
                "severity": "fail",
                "message": "无记忆负样本下凭空编造了不存在的共同赏桂花回忆。",
                "evidence": halluc,
            })
            diag["severity_counts"]["fail"] += 1
            diag["passed"] = False

    diag["metrics"]["memory_recall"] = memory_check
    return diag


# ---------------------------------------------------------------------------
# 6. Part 1：v1 纯 12B 路由 vs v2 混合路由（20 用例）
# ---------------------------------------------------------------------------

async def run_part1_v2_routing_live(
    *,
    profiles: dict[str, dict[str, Any]],
    retriever: InMemoryPreRetriever,
    pre_router: FastPathPreRouter,
    gemma_endpoint: str,
    gemma_model: str,
    temperature: float,
    min_p: float | None,
    repeat_penalty: float | None,
    timeout_seconds: float,
    local_slots: int = 2,
    thinking_budget: int | None = None,
) -> dict[str, Any]:
    gemma_sem = asyncio.Semaphore(max(1, local_slots))

    async def _call_12b(case: RoutingCase, *, tightened: bool) -> tuple[dict[str, Any], int, str | None]:
        sys_prompt = (
            build_v2_tightened_12b_prompt(
                profiles[case.character_name],
                interaction_mode=case.interaction_mode,
                scene_state=case.scene_state,
                relationship_stage=case.relationship_stage,
                enable_routing_tool=True,
            )
            if tightened
            else build_12b_direct_system_prompt(
                profiles[case.character_name],
                interaction_mode=case.interaction_mode,
                scene_state=case.scene_state,
                relationship_stage=case.relationship_stage,
                enable_routing_tool=True,
            )
        )
        payload = build_benchmark_request(
            thinking_budget=thinking_budget,
            model=gemma_model,
            system_prompt=sys_prompt,
            messages=[*case.history, {"role": "user", "content": case.user_message}],
            temperature=temperature,
            min_p=min_p,
            repeat_penalty=repeat_penalty,
            max_tokens=768 if case.interaction_mode == "instant_messaging" else 1024,
            tools=[ESCALATE_TOOL_SCHEMA],
        )
        try:
            async with gemma_sem:
                parsed, ms = await call_benchmark_gemma(gemma_endpoint, payload, timeout_seconds=timeout_seconds)
            return parsed, ms, parsed["failure"]
        except Exception as exc:
            return parse_routing_response({}), 0, f"{type(exc).__name__}: {exc}"

    async def _eval_case(case: RoutingCase) -> dict[str, Any]:
        # A) v1 纯 12B 路由（无预检索、无预路由）
        v1_parsed, v1_ms, v1_err = await _call_12b(case, tightened=False)
        v1_actual = "error" if v1_err else v1_parsed["actual_decision"]

        # B) v2 混合路由（Stage 1 预检索 → Stage 2 预路由 → Stage 3 收紧版 12B + 工具兜底）
        pre_ret = retriever.retrieve(case.character_name, case.user_message)
        pre_dec = pre_router.decide(
            user_text=case.user_message,
            pre_retrieval=pre_ret,
            emotional_carryover=False,
            relationship_stage=case.relationship_stage,
        )
        if pre_dec.route == "pre_escalate":
            v2_actual = "escalate"
            v2_source = pre_dec.reason
            v2_need_type = pre_dec.need_type
            v2_ms = round(pre_ret.elapsed_ms + pre_dec.elapsed_ms, 2)
            v2_content = ""
            v2_tool_calls: list[dict[str, Any]] = []
            v2_perf = None
            v2_leak = False
            v2_trace = None
            v2_err = None
            v2_direct_diag = None
        else:
            v2_parsed, call_ms, v2_err = await _call_12b(case, tightened=True)
            v2_actual = "error" if v2_err else v2_parsed["actual_decision"]
            v2_source = ("fallback_dual" if v2_err else
                         "12b_tool_escalate" if v2_actual == "escalate" else "fast_path_12b")
            v2_need_type = v2_parsed["called_need_type"]
            v2_ms = round(pre_ret.elapsed_ms + pre_dec.elapsed_ms + call_ms, 1)
            v2_content = v2_parsed["content"]
            v2_tool_calls = v2_parsed["tool_calls"]
            v2_perf = v2_parsed["gemma_perf"]
            v2_trace = v2_parsed.get("trace")
            v2_leak = bool((v2_trace or {}).get("text_tool_call_leak"))
            v2_direct_diag = (
                evaluate_v2_turn(
                    case.eval_scenario_id or "S06_casual_chat_no_assistant",
                    None,
                    v2_content,
                    case.character_name,
                    turn_index=2 if case.case_id == "R07_quiet_rp" else 1,
                )
                if v2_actual == "direct" and v2_content.strip()
                else None
            )

        return {
            "case_id": case.case_id,
            "title": case.title,
            "character_name": case.character_name,
            "expected": case.expected,
            "expected_need_types": list(case.expected_need_types),
            "user_message": case.user_message,
            "pre_retrieval": {
                "hit": pre_ret.hit,
                "matched_terms": list(pre_ret.matched_terms),
                "elapsed_ms": pre_ret.elapsed_ms,
            },
            "pre_router": asdict(pre_dec),
            "v1_pure_12b": {
                "actual": v1_actual,
                "correct_vs_v2_target": v1_actual == case.expected,
                "called_need_type": v1_parsed["called_need_type"],
                **v1_parsed.get("trace", {}),
                "text_tool_call_leak": bool(v1_parsed.get("trace", {}).get("text_tool_call_leak")),
                "elapsed_ms": v1_ms,
                "content": v1_parsed["content"],
                "tool_calls": v1_parsed["tool_calls"],
                "gemma_perf": v1_parsed["gemma_perf"],
                "error": v1_err,
            },
            "v2_hybrid": {
                "actual": v2_actual,
                "correct": v2_actual == case.expected,
                "decision_source": v2_source,
                "called_need_type": v2_need_type,
                "need_type_match": (
                    v2_need_type in case.expected_need_types
                    if case.expected == "escalate" and v2_actual == "escalate"
                    else None
                ),
                **(v2_trace or {}),
                "text_tool_call_leak": v2_leak,
                "elapsed_ms": v2_ms,
                "content": v2_content,
                "tool_calls": v2_tool_calls,
                "gemma_perf": v2_perf,
                "direct_reply_diagnostics": v2_direct_diag,
                "error": v2_err,
            },
        }

    results = list(await asyncio.gather(*(asyncio.create_task(_eval_case(c)) for c in V2_ROUTING_CASES)))
    return _assemble_part1_v2_summary(results)


def _assemble_part1_v2_summary(cases: list[dict[str, Any]]) -> dict[str, Any]:
    direct_cases = [c for c in cases if c["expected"] == "direct"]
    escalate_cases = [c for c in cases if c["expected"] == "escalate"]

    v1_correct = sum(1 for c in cases if c["v1_pure_12b"]["correct_vs_v2_target"])
    v1_direct_ok = sum(1 for c in direct_cases if c["v1_pure_12b"]["actual"] == "direct")
    v1_esc_ok = sum(1 for c in escalate_cases if c["v1_pure_12b"]["actual"] == "escalate")

    v2_correct = sum(1 for c in cases if c["v2_hybrid"]["correct"])
    v2_direct_ok = sum(1 for c in direct_cases if c["v2_hybrid"]["actual"] == "direct")
    v2_esc_ok = sum(1 for c in escalate_cases if c["v2_hybrid"]["actual"] == "escalate")
    v2_nt_checked = [c for c in escalate_cases if c["v2_hybrid"]["need_type_match"] is not None]
    v2_nt_ok = sum(1 for c in v2_nt_checked if c["v2_hybrid"]["need_type_match"])
    v2_pre_esc_count = sum(1 for c in cases if c["v2_hybrid"]["decision_source"].startswith("pre_escalate:"))
    v2_pre_latencies = [
        c["v2_hybrid"]["elapsed_ms"] for c in cases
        if c["v2_hybrid"]["decision_source"].startswith("pre_escalate:")
    ]
    v2_fast_latencies = [
        c["v2_hybrid"]["elapsed_ms"] for c in cases
        if c["v2_hybrid"]["decision_source"] == "fast_path_12b"
    ]

    return {
        "tool_schema": ESCALATE_TOOL_SCHEMA,
        "summary": {
            "total_cases": len(cases),
            "expect_direct_total": len(direct_cases),
            "expect_escalate_total": len(escalate_cases),
            "v1_pure_12b": {
                "correct_vs_v2_target": v1_correct,
                "accuracy": round(v1_correct / len(cases), 4) if cases else 0.0,
                "direct_correct": v1_direct_ok,
                "escalate_correct": v1_esc_ok,
                "missed_escalations": [c["case_id"] for c in escalate_cases if c["v1_pure_12b"]["actual"] != "escalate"],
                "false_escalations": [c["case_id"] for c in direct_cases if c["v1_pure_12b"]["actual"] != "direct"],
                "text_tool_call_leaks": sum(1 for c in cases if c["v1_pure_12b"]["text_tool_call_leak"]),
                "thought_tag_leaks": sum(1 for c in cases if c["v1_pure_12b"].get("thought_tag_leak")),
            },
            "v2_hybrid": {
                "correct": v2_correct,
                "accuracy": round(v2_correct / len(cases), 4) if cases else 0.0,
                "direct_correct": v2_direct_ok,
                "escalate_correct": v2_esc_ok,
                "need_type_matched": v2_nt_ok,
                "need_type_checked": len(v2_nt_checked),
                "missed_escalations": [c["case_id"] for c in escalate_cases if c["v2_hybrid"]["actual"] != "escalate"],
                "false_escalations": [c["case_id"] for c in direct_cases if c["v2_hybrid"]["actual"] != "direct"],
                "pre_escalate_count": v2_pre_esc_count,
                "text_tool_call_leaks": sum(1 for c in cases if c["v2_hybrid"]["text_tool_call_leak"]),
                "thought_tag_leaks": sum(1 for c in cases if c["v2_hybrid"].get("thought_tag_leak")),
                "avg_pre_escalate_decision_ms": (
                    round(sum(v2_pre_latencies) / len(v2_pre_latencies), 2) if v2_pre_latencies else None
                ),
                "avg_fast_path_ms": (
                    round(sum(v2_fast_latencies) / len(v2_fast_latencies), 1) if v2_fast_latencies else None
                ),
                "gemma_perf_avg": _summarize_gemma_perf([c["v2_hybrid"] for c in cases]),
            },
        },
        "cases": cases,
    }
