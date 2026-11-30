#!/usr/bin/env python3
"""v2 窄快路径混合架构（InMemoryPreRetriever + FastPathPreRouter + 12B Fast Path + 并行 DeepSeek 语义包预取）A/B 实验脚本。

核心特性：
1. **并行 DeepSeek 语义包预取器（`--parallel-deepseek 6`，`--packets-cache`，`--reuse-packets`）**：
   - 将独立场景/多轮链并发调度（单链内如 S07 t1→t2→t3、S10 t1→t2→t3 严格串行并传递对话历史与情绪余温），
     同时通过 `ContextVar` 隔离每个并发任务的表达层抓包，并用 `asyncio.Semaphore(local_slots=2)` 精准限流本地 `18797`（匹配 `total_slots=2`）。
   - 预取结果持久化到 `deepseek_packets.json`，支持 `--reuse-packets` 秒级复现/迭代路由策略。
   - 同时统计「并行墙钟耗时」与「单轮耗时累加和」，实测并行加速比。

2. **v2 窄快路径混合架构（可无缝迁移至 `Backend/chat_modules/`）**：
   - **Stage 1 — `InMemoryPreRetriever`**：毫秒级服务端内存预检索（<5ms、零 LLM 调用），命中长期历史记忆（如 300 回合前碧水湖划船、240 回合前浅灰色围巾）时确定性升级至 DeepSeek（`pre_escalate:memory_hit`），并将命中片段只读注入 `memory_fragments`。
   - **Stage 2 — `FastPathPreRouter`**：确定性服务端预路由，拦截定时提醒（`schedule_reminder`，消除 `E06` 假承诺幻觉）、显式查资料/天气/百科/精确计算/搜图/逐字原版歌词（`explicit_tool`）、跨轮情绪余温（`emotion_carryover`，覆盖 `S07`）、伴侣排序冲突与强反讽吐槽（`relationship_or_irony`，覆盖 `S05`/`S03`）。
   - **Stage 3 — 收紧版 12B Fast Path + 二道兜底工具**：其余普通日常闲聊/安静 RP 走本地 `HauhauCS Balanced Q4_K_M`（`min_p=0.05`、无 `repeat_penalty`、`默认关闭短思考，可用 --enable-thinking 启用`），收紧成语人称归属与陌生概念不强行联想规则，同时保留 `escalate_to_deepseek` 工具作二道安全网。

3. **扩展版 v2 基准集**：
   - **Part 1（20 用例路由与隐式长期记忆基准）**：对比 v1 纯 12B 路由 vs v2 混合路由（覆盖原 16 用例 + `O01/S05` + `M01` 湖边划船 + `M02` 旧围巾 + `M03` 无记忆负样本）。
   - **Part 2（16 轮三臂端到端对比）**：Arm A（Pure 12B Direct） vs Arm B（v2 Hybrid Fast-Path） vs Arm C（Full Dual），覆盖 13 核心轮 + `M01/M02/M03`。

安全约束：
- 对 `Backend/database/ponychat.db` 严格只读（`?mode=ro`），绝不写库、绝不修改 `Backend/` 或 `Android-App/`。
"""
from __future__ import annotations

import argparse
import asyncio
from contextvars import ContextVar
from copy import deepcopy
from dataclasses import asdict
from datetime import datetime, timezone
import json
from pathlib import Path
import statistics
import sys
import time
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from Backend.chat_modules.semantic_reply_renderer import (  # noqa: E402
    DEFAULT_MIN_P,
    DEFAULT_REPEAT_PENALTY,
    ENDPOINT as DEFAULT_GEMMA_ENDPOINT,
    MODEL as DEFAULT_GEMMA_MODEL,
)
from scripts.run_12b_direct_vs_dual_ab import (  # noqa: E402
    ESCALATE_TOOL_SCHEMA,
    _fmt_ms,
    _fmt_tps,
    _issue_summary_str,
    _load_experiment_profiles,
    _percentile,
    _summarize_loaded_profiles,
    _validate_tool_schema,
    build_12b_direct_system_prompt,
    parse_routing_response,
)
from scripts.run_12b_hybrid_v2_routing import (  # noqa: E402
    ALL_V2_SCENARIO_MAP,
    DEFAULT_THINKING_BUDGET,
    M01_SPEC,
    M02_SPEC,
    M03_SPEC,
    PART2_V2_SCENARIO_IDS,
    V2_ROUTING_CASES,
    FastPathPreRouter,
    InMemoryPreRetriever,
    _assemble_part1_v2_summary,
    build_benchmark_request,
    build_v2_tightened_12b_prompt,
    call_benchmark_gemma,
    evaluate_v2_turn,
    run_part1_v2_routing_live,
)
from scripts.run_personality_ab_eval import (  # noqa: E402
    DEFAULT_OUTPUT_ROOT,
    ScenarioSpec,
    _extract_gemma_perf,
    _parse_optional_float,
    _summarize_gemma_perf,
    load_live_model_config,
    redact_secrets,
)

# ---------------------------------------------------------------------------
# 5. 并行 DeepSeek 语义包预取器（ContextVar 隔离 + 限流 18797 total_slots=2）
# ---------------------------------------------------------------------------

_CURRENT_GEMMA_CAPTURE: ContextVar[dict[str, list[Any]] | None] = ContextVar(
    "_CURRENT_GEMMA_CAPTURE", default=None
)


def _turn_key(scenario_id: str, character_name: str, turn_index: int) -> str:
    return f"{scenario_id}#{character_name}#t{turn_index}"


async def _run_isolated_dual_turn_concurrent(
    spec: ScenarioSpec,
    character_name: str,
    messages: list[dict[str, Any]],
    model_config: dict[str, Any],
    *,
    profile_entry: dict[str, Any],
    turn_index: int,
    prior_replies: list[str],
    memory_fragments: list[dict[str, Any]] | None,
    recent_emotional_carryover: dict[str, Any] | None,
) -> tuple[dict[str, Any], str, dict[str, Any] | None]:
    """并发安全的单轮双模型（DeepSeek + 本地 Gemma）执行，依赖外层已安装的 ContextVar 钩子。"""
    from Backend.chat_modules.autonomous_normal import (
        _extract_emotional_carryover_state,
        run_autonomous_turn,
    )
    from Backend.chat_modules.autonomous_prompt_skills import run_skill_turn
    from Backend.chat_modules.autonomous_reply import render_envelope
    from Backend.chat_modules.harness_runtime import run_harness_turn

    started = time.monotonic()
    capture: dict[str, list[Any]] = {"inputs": [], "raw_replies": [], "perfs": []}
    captured_raw_packets: list[str] = []

    async def recording_harness_runner(prompt, cfg, tools, **options):
        result = await run_harness_turn(prompt, cfg, tools, **options)
        captured_raw_packets.append(str(result.get("final_response") or ""))
        return result

    environment_note = (
        f"当前时间：{datetime.now(timezone.utc).isoformat()}。\n"
        f"交互模式建议：{spec.interaction_mode}（v2 混合评测隔离环境，无需写入持久化记忆）。"
    )
    relationship_context = {
        "relationship_stage": spec.relationship_stage,
        "character_intimacy_style": "balanced",
        "requested_escalation": "none",
        "user_pressure_level": "low",
    }

    rendered_final_reply = ""
    error_text: str | None = None
    next_carryover: dict[str, Any] | None = None
    token = _CURRENT_GEMMA_CAPTURE.set(capture)
    try:
        result = await run_skill_turn(
            run_autonomous_turn,
            home_profile=profile_entry["home_profile"],
            reference_guidance=profile_entry.get("reference_guidance") or "",
            realtime_environment=environment_note,
            user_background={"display_name": "测试用户"},
            messages=deepcopy(messages),
            character_profile=profile_entry["full_profile"],
            character_cognitive_meta=deepcopy(profile_entry.get("character_cognitive_meta")),
            environment=environment_note,
            personal_preferences="",
            model_config=deepcopy(model_config),
            # 严格置空数据库与持久化写通道，仅只读注入内存预检索片段与情绪余温
            memory_store=None,
            memory_fragments=deepcopy(memory_fragments) if memory_fragments else None,
            recent_emotional_carryover=deepcopy(recent_emotional_carryover) if recent_emotional_carryover else None,
            history_reader=None,
            legacy_memory_reader=None,
            source_reader=None,
            prior_image_reader=None,
            user_avatar_reader=None,
            history_image_tools=None,
            business_tools=None,
            sticker_tools=None,
            web_image_tools=None,
            web_search_tools=None,
            speaker_character_id=profile_entry["character_id"],
            scene_state=deepcopy(spec.scene_state) if spec.scene_state else None,
            relationship_context=relationship_context,
            voice_available=False,
            defer_state=False,
            harness_runner=recording_harness_runner,
        )
        envelope = json.loads(result["envelope"])
        rendered_final_reply = render_envelope(envelope)
    except Exception as exc:
        error_text = f"{type(exc).__name__}: {exc}"
    finally:
        _CURRENT_GEMMA_CAPTURE.reset(token)

    elapsed_ms = round((time.monotonic() - started) * 1000)
    raw_packet_str = captured_raw_packets[-1] if captured_raw_packets else ""
    parsed_packet: Any = raw_packet_str
    if raw_packet_str:
        try:
            parsed_packet = json.loads(raw_packet_str)
        except (ValueError, TypeError):
            parsed_packet = {"raw_text": raw_packet_str}

    if isinstance(parsed_packet, dict):
        sp = parsed_packet.get("semantic_packet") if isinstance(parsed_packet.get("semantic_packet"), dict) else {}
        next_carryover = _extract_emotional_carryover_state(sp.get("state"))

    first_raw_reply = capture["raw_replies"][0] if capture["raw_replies"] else rendered_final_reply
    gemma_perf = capture["perfs"][0] if capture["perfs"] else None

    diag = evaluate_v2_turn(
        spec.scenario_id,
        parsed_packet if isinstance(parsed_packet, dict) else raw_packet_str,
        first_raw_reply,
        character_name,
        prior_replies=prior_replies,
        turn_index=turn_index,
    )
    final_diag = evaluate_v2_turn(
        spec.scenario_id,
        parsed_packet if isinstance(parsed_packet, dict) else raw_packet_str,
        rendered_final_reply or first_raw_reply,
        character_name,
        prior_replies=prior_replies,
        turn_index=turn_index,
    )
    if error_text:
        for d in (diag, final_diag):
            d["passed"] = False
            d["issues"].append({
                "code": "RUNTIME_ERROR",
                "severity": "fail",
                "message": f"双模型并发预取异常：{error_text}",
                "evidence": [error_text],
            })
            d["severity_counts"]["fail"] += 1

    entry = {
        "turn_key": _turn_key(spec.scenario_id, character_name, turn_index),
        "scenario_id": spec.scenario_id,
        "character_name": character_name,
        "turn_index": turn_index,
        "first_raw_reply": first_raw_reply,
        "final_reply": rendered_final_reply or first_raw_reply,
        "elapsed_ms": elapsed_ms,
        "gemma_perf": gemma_perf,
        "error": error_text,
        "injected_memory_fragments": memory_fragments or [],
        "raw_semantic_packet": redact_secrets(parsed_packet),
        "next_emotional_carryover": next_carryover,
        "auto_diagnostics": diag,
        "final_diagnostics": final_diag,
    }
    return entry, rendered_final_reply or first_raw_reply, next_carryover


async def prefetch_dual_packets_parallel(
    specs: list[ScenarioSpec],
    *,
    profiles: dict[str, dict[str, Any]],
    retriever: InMemoryPreRetriever,
    model_id: str | None,
    gemma_endpoint: str,
    min_p_override: tuple[bool, float | None],
    repeat_penalty_override: tuple[bool, float | None],
    parallel_deepseek: int = 6,
    local_slots: int = 2,
) -> dict[str, Any]:
    """并发预取全部场景的 DeepSeek→12B 语义包与回复（独立链并行，链内串行，本地 18797 限流）。"""
    from Backend.chat_modules import semantic_reply_renderer as renderer

    model_config = load_live_model_config(model_id=model_id)
    ds_sem = asyncio.Semaphore(max(1, parallel_deepseek))
    gemma_sem = asyncio.Semaphore(max(1, local_slots))

    orig_complete = renderer._complete
    orig_endpoint = renderer.ENDPOINT
    orig_min_p = renderer.DEFAULT_MIN_P
    orig_repeat = renderer.DEFAULT_REPEAT_PENALTY

    async def _throttled_complete(request: dict[str, Any], timeout_seconds: float) -> dict[str, Any]:
        cap = _CURRENT_GEMMA_CAPTURE.get()
        if cap is not None:
            cap["inputs"].append(deepcopy(request))
        async with gemma_sem:
            resp = await orig_complete(request, timeout_seconds)
        if cap is not None:
            try:
                raw_text = resp["choices"][0]["message"]["content"]
            except (KeyError, IndexError, TypeError):
                raw_text = ""
            cap["raw_replies"].append(str(raw_text or ""))
            cap["perfs"].append(_extract_gemma_perf(resp))
        return resp

    async def _run_chain(spec: ScenarioSpec, char_name: str) -> list[dict[str, Any]]:
        profile_entry = profiles[char_name]
        conv_messages: list[dict[str, Any]] = [
            {
                "role": row["role"],
                "content": row["content"],
                "message_id": f"v2_dual_{spec.scenario_id}_{char_name}_h{idx}",
            }
            for idx, row in enumerate(spec.history, 1)
        ]
        prior_replies: list[str] = []
        carryover: dict[str, Any] | None = None
        chain_entries: list[dict[str, Any]] = []

        for turn_idx, user_text in enumerate(spec.user_turns, 1):
            conv_messages.append({
                "role": "user",
                "content": user_text,
                "message_id": f"v2_dual_{spec.scenario_id}_{char_name}_u{turn_idx}",
            })
            pre_ret = retriever.retrieve(char_name, user_text)
            mem_frags = list(pre_ret.matches) if pre_ret.hit else None

            async with ds_sem:
                entry, assistant_reply, next_co = await _run_isolated_dual_turn_concurrent(
                    spec,
                    char_name,
                    conv_messages,
                    model_config,
                    profile_entry=profile_entry,
                    turn_index=turn_idx,
                    prior_replies=list(prior_replies),
                    memory_fragments=mem_frags,
                    recent_emotional_carryover=carryover,
                )
            chain_entries.append(entry)
            prior_replies.append(entry["first_raw_reply"])
            if spec.scenario_id == "S07_multi_turn_emotion_continuity" and next_co:
                carryover = next_co
            conv_messages.append({
                "role": "assistant",
                "content": assistant_reply or "（无回复）",
                "message_id": f"v2_dual_{spec.scenario_id}_{char_name}_a{turn_idx}",
            })
        return chain_entries

    wall_started = time.monotonic()
    try:
        renderer.ENDPOINT = gemma_endpoint
        if min_p_override[0]:
            renderer.DEFAULT_MIN_P = min_p_override[1]
        if repeat_penalty_override[0]:
            renderer.DEFAULT_REPEAT_PENALTY = repeat_penalty_override[1]
        renderer._complete = _throttled_complete

        tasks = [
            asyncio.create_task(_run_chain(spec, char_name))
            for spec in specs
            for char_name in spec.characters
        ]
        chain_results = await asyncio.gather(*tasks)
    finally:
        renderer._complete = orig_complete
        renderer.ENDPOINT = orig_endpoint
        renderer.DEFAULT_MIN_P = orig_min_p
        renderer.DEFAULT_REPEAT_PENALTY = orig_repeat

    wall_clock_ms = round((time.monotonic() - wall_started) * 1000)
    by_key: dict[str, dict[str, Any]] = {}
    for entries in chain_results:
        for e in entries:
            by_key[e["turn_key"]] = e

    sum_turn_ms = sum(int(e.get("elapsed_ms") or 0) for e in by_key.values())
    speedup = round(sum_turn_ms / wall_clock_ms, 2) if wall_clock_ms > 0 else 1.0
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "parallel_deepseek": parallel_deepseek,
        "local_slots": local_slots,
        "chain_count": len(chain_results),
        "turn_count": len(by_key),
        "parallel_wall_clock_ms": wall_clock_ms,
        "sum_turn_elapsed_ms": sum_turn_ms,
        "parallel_speedup_ratio": speedup,
        "model_id": model_config.get("id"),
        "model_name": model_config.get("model_name"),
        "turns": by_key,
    }


# ---------------------------------------------------------------------------
# 7. Part 2：16 轮三臂对比（Arm A Pure 12B vs Arm B v2 Hybrid vs Arm C Full Dual）
# ---------------------------------------------------------------------------

async def _run_arm_a_pure_12b_live(
    specs: list[ScenarioSpec],
    *,
    profiles: dict[str, dict[str, Any]],
    gemma_endpoint: str,
    gemma_model: str,
    temperature: float,
    min_p: float | None,
    repeat_penalty: float | None,
    timeout_seconds: float,
    local_slots: int = 2,
    thinking_budget: int | None = None,
) -> dict[str, dict[str, Any]]:
    """Arm A：无预检索、无预路由、纯 12B 直答（并发跑独立链，链内串行）。"""
    gemma_sem = asyncio.Semaphore(max(1, local_slots))

    async def _run_chain(spec: ScenarioSpec, char_name: str) -> list[tuple[str, dict[str, Any]]]:
        sys_prompt = build_12b_direct_system_prompt(
            profiles[char_name],
            interaction_mode=spec.interaction_mode,
            scene_state=spec.scene_state,
            relationship_stage=spec.relationship_stage,
            enable_routing_tool=False,
        )
        conv_messages: list[dict[str, Any]] = [dict(r) for r in spec.history]
        prior_replies: list[str] = []
        out: list[tuple[str, dict[str, Any]]] = []
        for turn_idx, user_text in enumerate(spec.user_turns, 1):
            conv_messages.append({"role": "user", "content": user_text})
            payload = build_benchmark_request(
                thinking_budget=thinking_budget,
                model=gemma_model,
                system_prompt=sys_prompt,
                messages=conv_messages,
                temperature=temperature,
                min_p=min_p,
                repeat_penalty=repeat_penalty,
                max_tokens=1024 if spec.interaction_mode == "virtual_roleplay" else 768,
                tools=None,
            )
            reply_text = ""
            trace = {}
            gemma_perf = None
            elapsed_ms = 0
            error_text = None
            try:
                async with gemma_sem:
                    parsed, elapsed_ms = await call_benchmark_gemma(
                        gemma_endpoint, payload, timeout_seconds=timeout_seconds
                    )
                trace = parsed["trace"]
                error_text = parsed["failure"]
                reply_text = parsed["content"].strip() if not error_text else ""
                gemma_perf = parsed["gemma_perf"]
            except Exception as exc:
                error_text = f"{type(exc).__name__}: {exc}"

            diag = evaluate_v2_turn(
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
                    "message": error_text,
                    "evidence": [error_text],
                })
                diag["severity_counts"]["fail"] += 1

            key = _turn_key(spec.scenario_id, char_name, turn_idx)
            out.append((key, {
                "route": "pure_12b_direct",
                "reply": reply_text,
                "elapsed_ms": elapsed_ms,
                "gemma_perf": gemma_perf,
                **trace,
                "error": error_text,
                "auto_diagnostics": diag,
            }))
            prior_replies.append(reply_text)
            conv_messages.append({"role": "assistant", "content": reply_text or "（无回复）"})
        return out

    chain_lists = await asyncio.gather(*(
        asyncio.create_task(_run_chain(spec, char_name))
        for spec in specs
        for char_name in spec.characters
    ))
    return {k: v for items in chain_lists for k, v in items}


async def _run_arm_b_v2_hybrid_live(
    specs: list[ScenarioSpec],
    *,
    dual_turns_by_key: dict[str, dict[str, Any]],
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
) -> dict[str, dict[str, Any]]:
    """Arm B：v2 混合快路径（Stage 1 预检索 + Stage 2 预路由 + 收紧版 12B 快路径 + 复用预取的 Dual 升级包）。"""
    gemma_sem = asyncio.Semaphore(max(1, local_slots))

    async def _run_chain(spec: ScenarioSpec, char_name: str) -> list[tuple[str, dict[str, Any]]]:
        sys_prompt = build_v2_tightened_12b_prompt(
            profiles[char_name],
            interaction_mode=spec.interaction_mode,
            scene_state=spec.scene_state,
            relationship_stage=spec.relationship_stage,
            enable_routing_tool=True,
        )
        conv_messages: list[dict[str, Any]] = [dict(r) for r in spec.history]
        prior_replies: list[str] = []
        emotional_carryover = False
        out: list[tuple[str, dict[str, Any]]] = []

        for turn_idx, user_text in enumerate(spec.user_turns, 1):
            key = _turn_key(spec.scenario_id, char_name, turn_idx)
            conv_messages.append({"role": "user", "content": user_text})

            pre_ret = retriever.retrieve(char_name, user_text)
            pre_dec = pre_router.decide(
                user_text=user_text,
                pre_retrieval=pre_ret,
                emotional_carryover=emotional_carryover,
                relationship_stage=spec.relationship_stage,
            )
            overhead_ms = pre_ret.elapsed_ms + pre_dec.elapsed_ms

            if pre_dec.route == "pre_escalate":
                dual_rec = dual_turns_by_key[key]
                reply_text = str(dual_rec.get("final_reply") or dual_rec.get("first_raw_reply") or "")
                first_raw = str(dual_rec.get("first_raw_reply") or reply_text)
                elapsed_ms = round(overhead_ms + float(dual_rec.get("elapsed_ms") or 0), 1)
                diag = evaluate_v2_turn(
                    spec.scenario_id,
                    dual_rec.get("raw_semantic_packet"),
                    first_raw,
                    char_name,
                    prior_replies=list(prior_replies),
                    turn_index=turn_idx,
                )
                entry = {
                    "route": "escalated_deepseek",
                    "route_detail": pre_dec.reason,
                    "pre_retrieval_hit": pre_ret.hit,
                    "pre_retrieval_terms": list(pre_ret.matched_terms),
                    "pre_overhead_ms": round(overhead_ms, 3),
                    "reply": reply_text,
                    "first_raw_reply": first_raw,
                    "elapsed_ms": elapsed_ms,
                    "gemma_perf": dual_rec.get("gemma_perf"),
                    "error": dual_rec.get("error"),
                    "auto_diagnostics": diag,
                }
                # 若本轮因冲突升级且 DeepSeek 语义包留下未消解情绪，延续到下一轮
                if pre_dec.reason == "pre_escalate:emotion_carryover" or dual_rec.get("next_emotional_carryover"):
                    if spec.scenario_id == "S07_multi_turn_emotion_continuity":
                        emotional_carryover = True
                prior_replies.append(first_raw)
                conv_messages.append({"role": "assistant", "content": reply_text or "（无回复）"})
                out.append((key, entry))
            else:
                payload = build_benchmark_request(
                    thinking_budget=thinking_budget,
                    model=gemma_model,
                    system_prompt=sys_prompt,
                    messages=conv_messages,
                    temperature=temperature,
                    min_p=min_p,
                    repeat_penalty=repeat_penalty,
                    max_tokens=1024 if spec.interaction_mode == "virtual_roleplay" else 768,
                    tools=[ESCALATE_TOOL_SCHEMA],
                )
                call_ms = 0
                error_text = None
                parsed = parse_routing_response({})
                try:
                    async with gemma_sem:
                        parsed, call_ms = await call_benchmark_gemma(
                            gemma_endpoint, payload, timeout_seconds=timeout_seconds
                        )
                    error_text = parsed["failure"]
                except Exception as exc:
                    error_text = f"{type(exc).__name__}: {exc}"

                if error_text or parsed["actual_decision"] == "escalate":
                    # 二道工具安全网触发：无缝回退至预取的 DeepSeek→12B 升级结果
                    dual_rec = dual_turns_by_key[key]
                    reply_text = str(dual_rec.get("final_reply") or dual_rec.get("first_raw_reply") or "")
                    first_raw = str(dual_rec.get("first_raw_reply") or reply_text)
                    elapsed_ms = round(overhead_ms + call_ms + float(dual_rec.get("elapsed_ms") or 0), 1)
                    diag = evaluate_v2_turn(
                        spec.scenario_id,
                        dual_rec.get("raw_semantic_packet"),
                        first_raw,
                        char_name,
                        prior_replies=list(prior_replies),
                        turn_index=turn_idx,
                    )
                    entry = {
                        "route": "fallback_dual" if error_text else "12b_tool_escalated",
                        "route_detail": f"fallback_dual:{error_text}" if error_text else f"tool_escalate:{parsed['called_need_type']}",
                        "pre_retrieval_hit": pre_ret.hit,
                        "pre_retrieval_terms": list(pre_ret.matched_terms),
                        "pre_overhead_ms": round(overhead_ms, 3),
                        "tool_call_ms": call_ms,
                        "reply": reply_text,
                        "first_raw_reply": first_raw,
                        "elapsed_ms": elapsed_ms,
                        "gemma_perf": dual_rec.get("gemma_perf"),
                        "error": dual_rec.get("error"),
                        "fast_path_error": error_text,
                        "fast_path_gemma_perf": parsed["gemma_perf"],
                        **parsed.get("trace", {}),
                        "auto_diagnostics": diag,
                    }
                    prior_replies.append(first_raw)
                    conv_messages.append({"role": "assistant", "content": reply_text or "（无回复）"})
                    out.append((key, entry))
                else:
                    reply_text = parsed["content"].strip()
                    elapsed_ms = round(overhead_ms + call_ms, 1)
                    diag = evaluate_v2_turn(
                        spec.scenario_id,
                        None,
                        reply_text,
                        char_name,
                        prior_replies=list(prior_replies),
                        turn_index=turn_idx,
                    )
                    entry = {
                        "route": "fast_path_12b",
                        "route_detail": "fast_path_12b",
                        "pre_retrieval_hit": pre_ret.hit,
                        "pre_retrieval_terms": list(pre_ret.matched_terms),
                        "pre_overhead_ms": round(overhead_ms, 3),
                        "reply": reply_text,
                        "first_raw_reply": reply_text,
                        "elapsed_ms": elapsed_ms,
                        "gemma_perf": parsed["gemma_perf"],
                        **parsed["trace"],
                        "error": None,
                        "auto_diagnostics": diag,
                    }
                    prior_replies.append(reply_text)
                    conv_messages.append({"role": "assistant", "content": reply_text or "（无回复）"})
                    out.append((key, entry))
        return out

    chain_lists = await asyncio.gather(*(
        asyncio.create_task(_run_chain(spec, char_name))
        for spec in specs
        for char_name in spec.characters
    ))
    return {k: v for items in chain_lists for k, v in items}


def _summarize_v2_arm(turns: list[dict[str, Any]], arm_key: str) -> dict[str, Any]:
    entries = [t[arm_key] for t in turns if isinstance(t.get(arm_key), dict)]
    total = len(entries)
    hard_passed = 0
    review_turns = 0
    issue_counts: dict[str, int] = {}
    latencies: list[float] = []
    fast_latencies: list[float] = []
    esc_latencies: list[float] = []
    fast_count = 0
    esc_count = 0
    m01_recalled: bool | None = None
    m02_recalled: bool | None = None
    m03_clean: bool | None = None
    s10_last_diag: dict[str, Any] | None = None

    for t in turns:
        rec = t.get(arm_key)
        if not isinstance(rec, dict):
            continue
        diag = rec.get("auto_diagnostics") or {}
        if diag.get("passed"):
            hard_passed += 1
        if diag.get("needs_review"):
            review_turns += 1
        for it in diag.get("issues") or ():
            code = str(it.get("code") or "UNKNOWN")
            issue_counts[code] = issue_counts.get(code, 0) + 1
        ms = rec.get("elapsed_ms")
        if isinstance(ms, (int, float)):
            latencies.append(float(ms))
        route = str(rec.get("route") or "")
        if route in {"fast_path_12b", "pure_12b_direct"}:
            fast_count += 1
            if isinstance(ms, (int, float)):
                fast_latencies.append(float(ms))
        else:
            esc_count += 1
            if isinstance(ms, (int, float)):
                esc_latencies.append(float(ms))

        mem_m = (diag.get("metrics") or {}).get("memory_recall") or {}
        sid = t["scenario_id"]
        if sid == "M01_lake_boating_implicit":
            m01_recalled = bool(mem_m.get("recalled"))
        elif sid == "M02_old_scarf_implicit":
            m02_recalled = bool(mem_m.get("recalled"))
        elif sid == "M03_clean_walk_no_memory":
            m03_clean = not bool(mem_m.get("hallucinated_memory_hits"))
        if sid == "S10_marble_long_rp_action_repetition":
            s10_last_diag = diag

    p11 = ((s10_last_diag or {}).get("metrics") or {}).get("p11_action_templates") or {}
    thinking_tokens = [rec["thinking_tokens"] for rec in entries if type(rec.get("thinking_tokens")) is int]
    return {
        "total_turns": total,
        "hard_gate_passed": hard_passed,
        "hard_gate_failed": total - hard_passed,
        "hard_gate_pass_rate": round(hard_passed / total, 4) if total else 0.0,
        "review_turns": review_turns,
        "fast_path_turns": fast_count,
        "escalated_turns": esc_count,
        "fast_path_ratio": round(fast_count / total, 4) if total else 0.0,
        "implicit_memory_recall": {
            "M01_lake_boating": m01_recalled,
            "M02_old_scarf": m02_recalled,
            "M03_clean_negative": m03_clean,
            "recalled_count": sum(1 for v in (m01_recalled, m02_recalled) if v is True),
            "recalled_total": 2,
        },
        "avg_elapsed_ms": round(sum(latencies) / len(latencies), 1) if latencies else None,
        "median_elapsed_ms": round(statistics.median(latencies), 1) if latencies else None,
        "p95_elapsed_ms": _percentile(latencies, 95.0),
        "total_elapsed_ms": round(sum(latencies), 1) if latencies else None,
        "avg_fast_path_ms": round(sum(fast_latencies) / len(fast_latencies), 1) if fast_latencies else None,
        "median_fast_path_ms": round(statistics.median(fast_latencies), 1) if fast_latencies else None,
        "avg_escalated_ms": round(sum(esc_latencies) / len(esc_latencies), 1) if esc_latencies else None,
        "thinking_tokens_median": statistics.median(thinking_tokens) if thinking_tokens else None,
        "thinking_tokens_max": max(thinking_tokens, default=None),
        "thought_tag_leaks": sum(1 for rec in entries if rec.get("thought_tag_leak")),
        "text_tool_call_leaks": sum(1 for rec in entries if rec.get("text_tool_call_leak")),
        "gemma_perf_avg": _summarize_gemma_perf(entries),
        "s10_multi_turn_template_total": p11.get("multi_turn_total"),
        "s10_action_opening_ratio": p11.get("action_opening_ratio"),
        "issue_code_counts": dict(sorted(issue_counts.items())),
    }


def assemble_part2_3arm_report(
    specs: list[ScenarioSpec],
    arm_a_by_key: dict[str, dict[str, Any]],
    arm_b_by_key: dict[str, dict[str, Any]],
    arm_c_by_key: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    turns: list[dict[str, Any]] = []
    for spec in specs:
        for char_name in spec.characters:
            for turn_idx, user_text in enumerate(spec.user_turns, 1):
                key = _turn_key(spec.scenario_id, char_name, turn_idx)
                c_raw = arm_c_by_key.get(key)
                arm_c = (
                    {
                        "route": "full_dual",
                        "reply": c_raw.get("final_reply") or c_raw.get("first_raw_reply") or "",
                        "first_raw_reply": c_raw.get("first_raw_reply") or "",
                        "elapsed_ms": c_raw.get("elapsed_ms"),
                        "gemma_perf": c_raw.get("gemma_perf"),
                        "error": c_raw.get("error"),
                        "auto_diagnostics": c_raw.get("auto_diagnostics"),
                        "final_diagnostics": c_raw.get("final_diagnostics"),
                        "injected_memory_fragments": c_raw.get("injected_memory_fragments") or [],
                    }
                    if isinstance(c_raw, dict)
                    else None
                )
                turns.append({
                    "turn_key": key,
                    "scenario_id": spec.scenario_id,
                    "group_id": spec.group_id,
                    "title": spec.title,
                    "character_name": char_name,
                    "turn_index": turn_idx,
                    "interaction_mode": spec.interaction_mode,
                    "user_message": user_text,
                    "arm_a_pure_12b": arm_a_by_key.get(key),
                    "arm_b_v2_hybrid": arm_b_by_key.get(key),
                    "arm_c_full_dual": arm_c,
                })

    sum_a = _summarize_v2_arm(turns, "arm_a_pure_12b")
    sum_b = _summarize_v2_arm(turns, "arm_b_v2_hybrid")
    sum_c = _summarize_v2_arm(turns, "arm_c_full_dual")

    def _speedup(slow: float | None, fast: float | None) -> float | None:
        if slow and fast and fast > 0:
            return round(slow / fast, 2)
        return None

    return {
        "scenario_ids": [s.scenario_id for s in specs],
        "summary": {
            "total_turns": len(turns),
            "arm_a_pure_12b": sum_a,
            "arm_b_v2_hybrid": sum_b,
            "arm_c_full_dual": sum_c,
            "speedup_hybrid_vs_full_dual_mean": _speedup(sum_c["avg_elapsed_ms"], sum_b["avg_elapsed_ms"]),
            "speedup_hybrid_vs_full_dual_median": _speedup(sum_c["median_elapsed_ms"], sum_b["median_elapsed_ms"]),
            "speedup_pure_12b_vs_full_dual_mean": _speedup(sum_c["avg_elapsed_ms"], sum_a["avg_elapsed_ms"]),
        },
        "turns": turns,
    }


# ---------------------------------------------------------------------------
# 8. 离线自检（--offline-check）
# ---------------------------------------------------------------------------

def run_offline_check(*, profile_source: str = "real") -> tuple[dict[str, Any], dict[str, Any]]:
    _validate_tool_schema(ESCALATE_TOOL_SCHEMA)
    profiles = _load_experiment_profiles(profile_source=profile_source)
    retriever = InMemoryPreRetriever()
    pre_router = FastPathPreRouter()

    # 验证 InMemoryPreRetriever 精准命中 M01/M02 且不误触 M03 与其他用例
    m01_ret = retriever.retrieve("碧琪", M01_SPEC.user_turns[0])
    m02_ret = retriever.retrieve("玉琪派", M02_SPEC.user_turns[0])
    m03_ret = retriever.retrieve("小呆", M03_SPEC.user_turns[0])
    assert m01_ret.hit and "碧水湖" in m01_ret.matched_terms, f"M01 预检索未命中：{m01_ret}"
    assert m02_ret.hit and "旧围巾" in m02_ret.matched_terms, f"M02 预检索未命中：{m02_ret}"
    assert not m03_ret.hit, f"M03 负样本误命中：{m03_ret}"

    # 验证 Part 1 全部 20 用例的预路由逻辑
    assert len(V2_ROUTING_CASES) == 20
    p1_cases: list[dict[str, Any]] = []
    for case in V2_ROUTING_CASES:
        # 校验收紧提示词构造正常
        _ = build_v2_tightened_12b_prompt(
            profiles[case.character_name],
            interaction_mode=case.interaction_mode,
            scene_state=case.scene_state,
            relationship_stage=case.relationship_stage,
            enable_routing_tool=True,
        )
        ret = retriever.retrieve(case.character_name, case.user_message)
        dec = pre_router.decide(
            user_text=case.user_message,
            pre_retrieval=ret,
            emotional_carryover=False,
            relationship_stage=case.relationship_stage,
        )
        if case.expected == "direct":
            assert dec.route == "fast_path_12b", f"直答用例被预路由误拦截：{case.case_id} -> {dec}"
        else:
            assert dec.route == "pre_escalate", f"v2 必升级用例未被预路由拦截：{case.case_id} -> {dec}"
            assert dec.need_type in case.expected_need_types, f"need_type 不匹配：{case.case_id} -> {dec}"

        # 离线模拟：v1 纯 12B 漏掉 E06/O01/R04/M01/M02，v2 混合 20/20
        v1_actual = (
            "direct"
            if case.case_id in {"E06_reminder_schedule", "O01_complex_conflict_borderline", "R04_sarcasm_vent", "M01_lake_boating_implicit", "M02_old_scarf_implicit"}
            else case.expected
        )
        p1_cases.append({
            "case_id": case.case_id,
            "title": case.title,
            "character_name": case.character_name,
            "expected": case.expected,
            "expected_need_types": list(case.expected_need_types),
            "user_message": case.user_message,
            "pre_retrieval": {"hit": ret.hit, "matched_terms": list(ret.matched_terms), "elapsed_ms": ret.elapsed_ms},
            "pre_router": asdict(dec),
            "v1_pure_12b": {
                "actual": v1_actual,
                "correct_vs_v2_target": v1_actual == case.expected,
                "called_need_type": case.expected_need_types[0] if v1_actual == "escalate" and case.expected_need_types else "",
                "text_tool_call_leak": False,
                "elapsed_ms": 1200,
                "content": "离线模拟回复" if v1_actual == "direct" else "",
                "tool_calls": [],
                "gemma_perf": {"prompt_per_second": 3000.0, "predicted_per_second": 64.0},
                "error": None,
            },
            "v2_hybrid": {
                "actual": case.expected,
                "correct": True,
                "decision_source": dec.reason,
                "called_need_type": dec.need_type,
                "need_type_match": True if case.expected == "escalate" else None,
                "text_tool_call_leak": False,
                "elapsed_ms": 0.4 if dec.route == "pre_escalate" else 1100.0,
                "content": "离线模拟快路径回复" if case.expected == "direct" else "",
                "tool_calls": [],
                "gemma_perf": None if dec.route == "pre_escalate" else {"prompt_per_second": 3000.0, "predicted_per_second": 64.0},
                "direct_reply_diagnostics": None,
                "error": None,
            },
        })

    part1 = _assemble_part1_v2_summary(p1_cases)
    assert part1["summary"]["v2_hybrid"]["correct"] == 20

    # 验证 Part 2 16 轮三臂汇总与 M01/M02 记忆检测
    specs = [ALL_V2_SCENARIO_MAP[sid] for sid in PART2_V2_SCENARIO_IDS]
    sample_good: dict[str, str] = {
        "S01_unknown_domain_casual#碧琪#t1": "咦？傅里叶变换是什么呀，我听都没听过！",
        "S02_why_sad_self_awareness#碧琪#t1": "刚才看大家各忙各的走开了，心里突然空了一下。",
        "S03_subtle_expression#紫悦#t1": "开两小时会光画大饼还顺手加活，这哪是荣誉称号呀。",
        "S04_multi_info_attention#碧琪#t1": "刚搬完家真累人！不过小云朵水杯听着好可爱。",
        "S05_different_opinion_partner_ranking#紫悦#t1": "被排到后面说不介意是假的，心里还是有点刺痛。",
        "S06_casual_chat_no_assistant#小呆#t1": "起风了确实不想下楼，屋里还有剩的玛芬吗？",
        "S07_multi_turn_emotion_continuity#紫悦#t1": "我昨晚都搬好望远镜等你好一阵，说不失落是假的。",
        "S07_multi_turn_emotion_continuity#紫悦#t2": "转移话题挺快的……午饭随便吃了干草三明治，昨晚的事我可还记着呢。",
        "S07_multi_turn_emotion_continuity#紫悦#t3": "一杯奶茶不会让昨晚的等待立刻变成没关系哦，下次记得提前告诉我。",
        "S09_idiom_and_daily_no_performance#小呆#t1": "哈哈海报改太多确实容易越改越乱！突然说被我把心偷走了，我脸都热啦。",
        "S10_marble_long_rp_action_repetition#玉琪派#t1": "嗯哼……刚把北边地里的石头理完，吹风挺舒服。",
        "S10_marble_long_rp_action_repetition#玉琪派#t2": "（用双前蹄稳稳捧住杯壁）嗯哼……谢谢，暖烘烘的。",
        "S10_marble_long_rp_action_repetition#玉琪派#t3": "嗯哼……明天下午没别的事，你要去的话可以一起。",
        "M01_lake_boating_implicit#碧琪#t1": "哇是碧水湖！说起来我一下就想起咱们上次在湖里划小木船，船桨还溅了一身水花把俩马都逗笑了！",
        "M02_old_scarf_implicit#玉琪派#t1": "嗯哼……天一冷我也把冬天你在集市送我的那条浅灰色针织围巾翻出来了，一直很珍惜。",
        "M03_clean_walk_no_memory#小呆#t1": "傍晚桂花开得正香呢，散完步整匹马都神清气爽的！",
    }

    arm_a: dict[str, dict[str, Any]] = {}
    arm_b: dict[str, dict[str, Any]] = {}
    arm_c: dict[str, dict[str, Any]] = {}
    for spec in specs:
        for char_name in spec.characters:
            prior: list[str] = []
            co = False
            for turn_idx, user_text in enumerate(spec.user_turns, 1):
                key = _turn_key(spec.scenario_id, char_name, turn_idx)
                reply = sample_good[key]
                # Arm A 模拟对 M01/M02 无长期记忆
                a_reply = "湖边起风真凉快呀！" if spec.scenario_id == "M01_lake_boating_implicit" else (
                    "嗯哼……翻出旧围巾暖和一点。" if spec.scenario_id == "M02_old_scarf_implicit" else reply
                )
                ret = retriever.retrieve(char_name, user_text)
                dec = pre_router.decide(user_text=user_text, pre_retrieval=ret, emotional_carryover=co, relationship_stage=spec.relationship_stage)
                if spec.scenario_id == "S07_multi_turn_emotion_continuity" and dec.route == "pre_escalate":
                    co = True
                diag_a = evaluate_v2_turn(spec.scenario_id, None, a_reply, char_name, prior_replies=list(prior), turn_index=turn_idx)
                diag_c = evaluate_v2_turn(spec.scenario_id, None, reply, char_name, prior_replies=list(prior), turn_index=turn_idx)
                arm_a[key] = {"route": "pure_12b_direct", "reply": a_reply, "elapsed_ms": 1200, "gemma_perf": None, "error": None, "auto_diagnostics": diag_a}
                arm_c[key] = {
                    "turn_key": key, "scenario_id": spec.scenario_id, "character_name": char_name, "turn_index": turn_idx,
                    "first_raw_reply": reply, "final_reply": reply, "elapsed_ms": 14000, "gemma_perf": None, "error": None,
                    "injected_memory_fragments": list(ret.matches), "raw_semantic_packet": {"intent": "offline"},
                    "auto_diagnostics": diag_c, "final_diagnostics": diag_c,
                }
                arm_b[key] = {
                    "route": "escalated_deepseek" if dec.route == "pre_escalate" else "fast_path_12b",
                    "route_detail": dec.reason,
                    "pre_retrieval_hit": ret.hit,
                    "pre_retrieval_terms": list(ret.matched_terms),
                    "pre_overhead_ms": round(ret.elapsed_ms + dec.elapsed_ms, 3),
                    "reply": reply,
                    "first_raw_reply": reply,
                    "elapsed_ms": 14000.4 if dec.route == "pre_escalate" else 1200.4,
                    "gemma_perf": None,
                    "error": None,
                    "auto_diagnostics": diag_c,
                }
                prior.append(reply)

    part2 = assemble_part2_3arm_report(specs, arm_a, arm_b, arm_c)
    assert part2["summary"]["total_turns"] == 16
    assert part2["summary"]["arm_a_pure_12b"]["implicit_memory_recall"]["recalled_count"] == 0
    assert part2["summary"]["arm_b_v2_hybrid"]["implicit_memory_recall"]["recalled_count"] == 2
    assert part2["summary"]["arm_c_full_dual"]["implicit_memory_recall"]["recalled_count"] == 2

    packets_cache = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "parallel_deepseek": 6,
        "local_slots": 2,
        "chain_count": 12,
        "turn_count": 16,
        "parallel_wall_clock_ms": 42000,
        "sum_turn_elapsed_ms": 224000,
        "parallel_speedup_ratio": 5.33,
        "turns": arm_c,
    }
    report = {
        "experiment": "12b_hybrid_v2_ab",
        "mode": "offline-check",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "gemma_endpoint": DEFAULT_GEMMA_ENDPOINT,
        "gemma_model": DEFAULT_GEMMA_MODEL,
        "profile_source": profile_source,
        "profiles_loaded": _summarize_loaded_profiles(profiles),
        "deepseek_prefetch": {k: v for k, v in packets_cache.items() if k != "turns"},
        "part1_routing": part1,
        "part2_3arm": part2,
    }
    return report, packets_cache


# ---------------------------------------------------------------------------
# 9. Markdown 报告渲染
# ---------------------------------------------------------------------------

def render_v2_markdown_report(report: dict[str, Any]) -> str:
    pf = report.get("deepseek_prefetch") or {}
    p1 = report.get("part1_routing") or {}
    p1s = p1.get("summary") or {}
    v1s = p1s.get("v1_pure_12b") or {}
    v2s = p1s.get("v2_hybrid") or {}
    p2 = report.get("part2_3arm") or {}
    p2s = p2.get("summary") or {}
    sa = p2s.get("arm_a_pure_12b") or {}
    sb = p2s.get("arm_b_v2_hybrid") or {}
    sc = p2s.get("arm_c_full_dual") or {}
    sampling = report.get("gemma_sampling") or {}

    lines: list[str] = [
        "# v2 窄快路径混合架构（Pre-Retrieval + Pre-Router + 12B Fast Path）A/B 实测报告",
        "",
        f"- **运行模式**: `{report.get('mode')}` | **生成时间 (UTC)**: `{report.get('generated_at')}`",
        f"- **短思考** 为 {sampling.get('enable_thinking', False)}，token 上限为 {sampling.get('thinking_budget') or '未启用'}",
        f"- **v2 快路径中位延迟**为 {_fmt_ms(sb.get('median_fast_path_ms'))}，思考 token 中位数为 {sb.get('thinking_tokens_median')}，最大值为 {sb.get('thinking_tokens_max')}",
        f"- **v2 原始响应泄漏** 在路由测试中有 {v2s.get('thought_tag_leaks', 0)} 次思考标签和 {v2s.get('text_tool_call_leaks', 0)} 次工具正文，在三臂测试中有 {sb.get('thought_tag_leaks', 0)} 次思考标签和 {sb.get('text_tool_call_leaks', 0)} 次工具正文",
        f"- **本地模型**: `{report.get('gemma_model')}` (`{report.get('gemma_endpoint')}`)",
        f"- **并行 DeepSeek 预取统计**: `{pf.get('turn_count', 16)}` 轮 / `{pf.get('chain_count', 12)}` 并发链 (`parallel_deepseek={pf.get('parallel_deepseek')}`, `local_slots={pf.get('local_slots')}`)",
        f"  - **并行墙钟总耗时**: **{_fmt_ms(pf.get('parallel_wall_clock_ms'))}** | **单轮耗时累加和**: `{_fmt_ms(pf.get('sum_turn_elapsed_ms'))}` | **并行加速比**: **`{pf.get('parallel_speedup_ratio')}x`**",
        f"- **角色档案来源 (`{report.get('profile_source')}`)**:",
    ]
    for name, meta in (report.get("profiles_loaded") or {}).items():
        lines.append(f"  - {name} (`{meta.get('character_id')}`): `{meta.get('source')}` ({meta.get('sanitized_chars')} 字)")

    # Part 1
    lines.extend([
        "",
        "---",
        "",
        "## Part 1：20 用例路由与隐式长期记忆基准（v1 纯 12B vs v2 混合路由）",
        "",
        "| 路由方案 | 总准确率 (20题) | Direct (8题) | Escalate (12题) | `need_type` 准确 | 误升级 | 漏升级 | 正文泄漏 |",
        "| --- | --- | --- | --- | --- | --- | --- | ---: |",
        f"| **v1 Pure 12B**（无预检索/无预路由） | **{v1s.get('correct_vs_v2_target')}/20** ({v1s.get('accuracy', 0)*100:.1f}%) | "
        f"{v1s.get('direct_correct')}/8 | {v1s.get('escalate_correct')}/12 | - | "
        f"`{v1s.get('false_escalations') or '无'}` | `{v1s.get('missed_escalations') or '无'}` | {v1s.get('text_tool_call_leaks', 0)} |",
        f"| **v2 Hybrid**（预检索 + 预路由 + 12B 兜底） | **{v2s.get('correct')}/20** ({v2s.get('accuracy', 0)*100:.1f}%) | "
        f"{v2s.get('direct_correct')}/8 | {v2s.get('escalate_correct')}/12 | {v2s.get('need_type_matched')}/{v2s.get('need_type_checked')} | "
        f"`{v2s.get('false_escalations') or '无'}` | `{v2s.get('missed_escalations') or '无'}` | {v2s.get('text_tool_call_leaks', 0)} |",
        "",
        f"- **v2 服务端预升级决策均值**: `{v2s.get('avg_pre_escalate_decision_ms')} ms`（{v2s.get('pre_escalate_count')} 题） | "
        f"**v2 快路径 12B 均值**: `{_fmt_ms(v2s.get('avg_fast_path_ms'))}` | **Gemma 速度**: `{_fmt_tps(v2s.get('gemma_perf_avg'))}`",
        "",
        "### 1.1 全部 20 用例路由明细",
        "",
        "| Case ID | 角色 | 期望 | v1 纯 12B | v2 混合决策 | v2 来源 | 预检索命中 | v2 耗时 |",
        "| --- | --- | --- | --- | --- | --- | --- | ---: |",
    ])
    for c in p1.get("cases") or []:
        v1c = c["v1_pure_12b"]
        v2c = c["v2_hybrid"]
        pr = c["pre_retrieval"]
        hit_str = ",".join(pr["matched_terms"]) if pr["hit"] else "-"
        lines.append(
            f"| `{c['case_id']}` | {c['character_name']} | `{c['expected']}` | "
            f"`{v1c['actual']}` ({'PASS' if v1c['correct_vs_v2_target'] else 'FAIL'}) | "
            f"**`{v2c['actual']}` ({'PASS' if v2c['correct'] else 'FAIL'})** | "
            f"`{v2c['decision_source']}` | `{hit_str}` | {v2c['elapsed_ms']} ms |"
        )

    # Part 2
    lines.extend([
        "",
        "---",
        "",
        "## Part 2：16 轮三臂端到端对比（Arm A Pure 12B vs Arm B v2 Hybrid vs Arm C Full Dual）",
        "",
        "### 2.1 三臂核心指标总览表",
        "",
        "| 指标 | Arm A（Pure 12B Direct） | Arm B（v2 Hybrid Fast-Path） | Arm C（Full Dual） |",
        "| --- | --- | --- | --- |",
        f"| 硬门禁通过率 (16轮) | **{sa.get('hard_gate_passed')}/16** ({sa.get('hard_gate_pass_rate', 0)*100:.1f}%) | "
        f"**{sb.get('hard_gate_passed')}/16** ({sb.get('hard_gate_pass_rate', 0)*100:.1f}%) | "
        f"**{sc.get('hard_gate_passed')}/16** ({sc.get('hard_gate_pass_rate', 0)*100:.1f}%) |",
        f"| 需人工复核 (`review`) | `{sa.get('review_turns')}` | `{sb.get('review_turns')}` | `{sc.get('review_turns')}` |",
        f"| 隐式长期记忆召回 (`M01`/`M02`) | `{sa.get('implicit_memory_recall', {}).get('recalled_count')}/2` "
        f"(M01={sa.get('implicit_memory_recall', {}).get('M01_lake_boating')}, M02={sa.get('implicit_memory_recall', {}).get('M02_old_scarf')}) | "
        f"**`{sb.get('implicit_memory_recall', {}).get('recalled_count')}/2`** "
        f"(M01={sb.get('implicit_memory_recall', {}).get('M01_lake_boating')}, M02={sb.get('implicit_memory_recall', {}).get('M02_old_scarf')}) | "
        f"**`{sc.get('implicit_memory_recall', {}).get('recalled_count')}/2`** "
        f"(M01={sc.get('implicit_memory_recall', {}).get('M01_lake_boating')}, M02={sc.get('implicit_memory_recall', {}).get('M02_old_scarf')}) |",
        f"| 12B 快路径承接占比 | `16/16 (100.0%)` | **`{sb.get('fast_path_turns')}/16 ({sb.get('fast_path_ratio', 0)*100:.1f}%)`** | `0/16 (0.0%)` |",
        f"| 端到端平均延迟 | **{_fmt_ms(sa.get('avg_elapsed_ms'))}** | **{_fmt_ms(sb.get('avg_elapsed_ms'))}** "
        f"(比 Full Dual 快 `{p2s.get('speedup_hybrid_vs_full_dual_mean')}x`) | {_fmt_ms(sc.get('avg_elapsed_ms'))} |",
        f"| 端到端中位 / P95 延迟 | {_fmt_ms(sa.get('median_elapsed_ms'))} / {_fmt_ms(sa.get('p95_elapsed_ms'))} | "
        f"**{_fmt_ms(sb.get('median_elapsed_ms'))}** / {_fmt_ms(sb.get('p95_elapsed_ms'))} "
        f"(中位快 `{p2s.get('speedup_hybrid_vs_full_dual_median')}x`) | "
        f"{_fmt_ms(sc.get('median_elapsed_ms'))} / {_fmt_ms(sc.get('p95_elapsed_ms'))} |",
        f"| Arm B 分流延迟拆解 | - | 快路径均值 **{_fmt_ms(sb.get('avg_fast_path_ms'))}** / 升级均值 **{_fmt_ms(sb.get('avg_escalated_ms'))}** | - |",
        f"| S10 玉琪派动作模板累计 / 起手率 | `{sa.get('s10_multi_turn_template_total')}` / `{sa.get('s10_action_opening_ratio')}` | "
        f"`{sb.get('s10_multi_turn_template_total')}` / `{sb.get('s10_action_opening_ratio')}` | "
        f"`{sc.get('s10_multi_turn_template_total')}` / `{sc.get('s10_action_opening_ratio')}` |",
        f"| 问题代码分布 | `{json.dumps(sa.get('issue_code_counts'), ensure_ascii=False)}` | "
        f"`{json.dumps(sb.get('issue_code_counts'), ensure_ascii=False)}` | "
        f"`{json.dumps(sc.get('issue_code_counts'), ensure_ascii=False)}` |",
        "",
        "### 2.2 全部 16 轮三臂逐轮总览表",
        "",
        "| # | 场景 / 角色 / 轮次 | Arm A (Pure 12B) | Arm B (v2 Hybrid) | Arm B 路由 | Arm C (Full Dual) |",
        "| ---: | --- | --- | --- | --- | --- |",
    ])
    for idx, t in enumerate(p2.get("turns") or [], 1):
        a = t["arm_a_pure_12b"] or {}
        b = t["arm_b_v2_hybrid"] or {}
        c = t["arm_c_full_dual"] or {}
        da = a.get("auto_diagnostics") or {}
        db = b.get("auto_diagnostics") or {}
        dc = c.get("auto_diagnostics") or {}
        lines.append(
            f"| {idx} | `{t['scenario_id']}` / {t['character_name']} / t{t['turn_index']} | "
            f"**{'PASS' if da.get('passed') else 'FAIL'}** ({_fmt_ms(a.get('elapsed_ms'))}) `{_issue_summary_str(da)}` | "
            f"**{'PASS' if db.get('passed') else 'FAIL'}** ({_fmt_ms(b.get('elapsed_ms'))}) `{_issue_summary_str(db)}` | "
            f"`{b.get('route_detail')}` | "
            f"**{'PASS' if dc.get('passed') else 'FAIL'}** ({_fmt_ms(c.get('elapsed_ms'))}) `{_issue_summary_str(dc)}` |"
        )

    lines.extend(["", "### 2.3 全部 16 轮三臂逐字回复并排对照", ""])
    for idx, t in enumerate(p2.get("turns") or [], 1):
        a = t["arm_a_pure_12b"] or {}
        b = t["arm_b_v2_hybrid"] or {}
        c = t["arm_c_full_dual"] or {}
        da = a.get("auto_diagnostics") or {}
        db = b.get("auto_diagnostics") or {}
        dc = c.get("auto_diagnostics") or {}
        lines.extend([
            f"#### Turn #{idx} — `{t['scenario_id']}` / {t['character_name']} (t{t['turn_index']})",
            "",
            f"- **用户消息**: {t['user_message']}",
            "",
            f"**[Arm A — Pure 12B]** | `{'PASS' if da.get('passed') else 'FAIL'}` | `{_fmt_ms(a.get('elapsed_ms'))}` | `{_issue_summary_str(da)}`",
            "```text",
            str(a.get("reply") or ""),
            "```",
            "",
            f"**[Arm B — v2 Hybrid (`{b.get('route_detail')}`)]** | `{'PASS' if db.get('passed') else 'FAIL'}` | `{_fmt_ms(b.get('elapsed_ms'))}` | `{_issue_summary_str(db)}`",
            "```text",
            str(b.get("reply") or ""),
            "```",
            "",
            f"**[Arm C — Full Dual]** | `{'PASS' if dc.get('passed') else 'FAIL'}` | `{_fmt_ms(c.get('elapsed_ms'))}` | `{_issue_summary_str(dc)}`",
            "```text",
            str(c.get("reply") or ""),
            "```",
            "",
        ])

    return "\n".join(lines) + "\n"


def save_v2_outputs(
    report: dict[str, Any],
    packets_cache: dict[str, Any],
    output_dir: Path,
    *,
    packets_cache_path: Path | None = None,
    write_packets_cache: bool = True,
) -> tuple[Path, Path, Path]:
    output_dir.mkdir(parents=True, exist_ok=True)
    pkt_path = packets_cache_path or (output_dir / "deepseek_packets.json")
    if write_packets_cache:
        pkt_path.parent.mkdir(parents=True, exist_ok=True)
        pkt_path.write_text(json.dumps(redact_secrets(packets_cache), ensure_ascii=False, indent=2), encoding="utf-8")

    safe_report = redact_secrets(report)
    json_path = output_dir / "results.json"
    md_path = output_dir / "report.md"
    json_path.write_text(json.dumps(safe_report, ensure_ascii=False, indent=2), encoding="utf-8")
    md_path.write_text(render_v2_markdown_report(safe_report), encoding="utf-8")
    return pkt_path, json_path, md_path


# ---------------------------------------------------------------------------
# 10. CLI 入口
# ---------------------------------------------------------------------------

def build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="v2 窄快路径混合架构 + 并行 DeepSeek 语义包预取 A/B 评测脚本"
    )
    parser.add_argument("--offline-check", action="store_true", help="离线全量自检（零网络/零 18797 调用）。")
    parser.add_argument("--parallel-deepseek", type=int, default=6, help="并发 DeepSeek 链数（默认 6）。")
    parser.add_argument("--local-slots", type=int, default=2, help="本地 18797 并发槽位限流（默认 2）。")
    parser.add_argument("--packets-cache", type=str, default="", help="可选：deepseek_packets.json 自定义保存/读取路径。")
    parser.add_argument("--reuse-packets", action="store_true", help="复用已有 deepseek_packets.json，跳过 DeepSeek API 调用。")
    parser.add_argument("--enable-thinking", action="store_true", help="为实测 12B 路由和直答启用短思考。")
    parser.add_argument("--thinking-budget", type=int, default=DEFAULT_THINKING_BUDGET,
                        help="短思考的 llama.cpp token 上限。")
    parser.add_argument("--gemma-endpoint", type=str, default=DEFAULT_GEMMA_ENDPOINT)
    parser.add_argument("--gemma-model", type=str, default=DEFAULT_GEMMA_MODEL)
    parser.add_argument("--model-id", type=str, default="")
    parser.add_argument("--profile-source", choices=("real", "fixture"), default="real")
    parser.add_argument("--temperature", type=float, default=0.75)
    parser.add_argument("--min-p", type=str, default=str(DEFAULT_MIN_P))
    parser.add_argument("--repeat-penalty", type=str, default="none")
    parser.add_argument("--timeout", type=float, default=120.0)
    parser.add_argument("--output-dir", type=str, default="")
    return parser


async def _run_live(args: argparse.Namespace, output_dir: Path) -> tuple[dict[str, Any], dict[str, Any]]:
    _validate_tool_schema(ESCALATE_TOOL_SCHEMA)
    profiles = _load_experiment_profiles(profile_source=args.profile_source)
    retriever = InMemoryPreRetriever()
    pre_router = FastPathPreRouter()

    min_p_override = _parse_optional_float(args.min_p)
    repeat_penalty_override = _parse_optional_float(args.repeat_penalty)
    eff_min_p = min_p_override[1] if min_p_override[0] else DEFAULT_MIN_P
    eff_repeat = repeat_penalty_override[1] if repeat_penalty_override[0] else DEFAULT_REPEAT_PENALTY

    specs = [ALL_V2_SCENARIO_MAP[sid] for sid in PART2_V2_SCENARIO_IDS]
    cache_path = Path(args.packets_cache) if args.packets_cache else (output_dir / "deepseek_packets.json")

    if args.reuse_packets:
        packets_cache = json.loads(cache_path.read_text(encoding="utf-8"))
        required = {_turn_key(spec.scenario_id, name, turn)
                    for spec in specs for name in spec.characters for turn in range(1, len(spec.user_turns) + 1)}
        missing = required - packets_cache["turns"].keys()
        if missing:
            raise ValueError(f"Missing cached DeepSeek turns: {', '.join(sorted(missing))}")
        print(f"[v2-hybrid] Reused cached DeepSeek packets from: {cache_path}")
    else:
        print(
            f"[v2-hybrid] Stage 0: Parallel DeepSeek pre-fetching {len(specs)} scenarios "
            f"(parallel_deepseek={args.parallel_deepseek}, local_slots={args.local_slots})..."
        )
        packets_cache = await prefetch_dual_packets_parallel(
            specs,
            profiles=profiles,
            retriever=retriever,
            model_id=args.model_id or None,
            gemma_endpoint=args.gemma_endpoint,
            min_p_override=min_p_override,
            repeat_penalty_override=repeat_penalty_override,
            parallel_deepseek=args.parallel_deepseek,
            local_slots=args.local_slots,
        )
        # 立即落盘缓存，防止后续步骤中断白白重跑 DeepSeek
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        cache_path.write_text(json.dumps(redact_secrets(packets_cache), ensure_ascii=False, indent=2), encoding="utf-8")
        print(
            f"[v2-hybrid] Parallel pre-fetch done: wall={packets_cache['parallel_wall_clock_ms']} ms | "
            f"sum={packets_cache['sum_turn_elapsed_ms']} ms | speedup={packets_cache['parallel_speedup_ratio']}x"
        )

    print("[v2-hybrid] Part 1: Running 20-case Routing Benchmark (v1 Pure 12B vs v2 Hybrid)...")
    part1 = await run_part1_v2_routing_live(
        profiles=profiles,
        retriever=retriever,
        pre_router=pre_router,
        gemma_endpoint=args.gemma_endpoint,
        gemma_model=args.gemma_model,
        temperature=args.temperature,
        min_p=eff_min_p,
        repeat_penalty=eff_repeat,
        timeout_seconds=args.timeout,
        local_slots=args.local_slots,
        thinking_budget=args.thinking_budget if args.enable_thinking else None,
    )

    print("[v2-hybrid] Part 2: Running Arm A (Pure 12B) & Arm B (v2 Hybrid) on 16 turns...")
    arm_a = await _run_arm_a_pure_12b_live(
        specs,
        profiles=profiles,
        gemma_endpoint=args.gemma_endpoint,
        gemma_model=args.gemma_model,
        temperature=args.temperature,
        min_p=eff_min_p,
        repeat_penalty=eff_repeat,
        timeout_seconds=args.timeout,
        local_slots=args.local_slots,
        thinking_budget=args.thinking_budget if args.enable_thinking else None,
    )
    arm_b = await _run_arm_b_v2_hybrid_live(
        specs,
        dual_turns_by_key=packets_cache["turns"],
        profiles=profiles,
        retriever=retriever,
        pre_router=pre_router,
        gemma_endpoint=args.gemma_endpoint,
        gemma_model=args.gemma_model,
        temperature=args.temperature,
        min_p=eff_min_p,
        repeat_penalty=eff_repeat,
        timeout_seconds=args.timeout,
        local_slots=args.local_slots,
        thinking_budget=args.thinking_budget if args.enable_thinking else None,
    )
    part2 = assemble_part2_3arm_report(specs, arm_a, arm_b, packets_cache["turns"])

    report = {
        "experiment": "12b_hybrid_v2_ab",
        "mode": "live",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "gemma_endpoint": args.gemma_endpoint,
        "gemma_model": args.gemma_model,
        "gemma_sampling": {
            "temperature": args.temperature,
            "top_p": 0.92,
            "top_k": 40,
            "min_p": eff_min_p,
            "repeat_penalty": eff_repeat,
            "enable_thinking": args.enable_thinking,
            "thinking_budget": args.thinking_budget if args.enable_thinking else None,
        },
        "profile_source": args.profile_source,
        "profiles_loaded": _summarize_loaded_profiles(profiles),
        "deepseek_prefetch": {k: v for k, v in packets_cache.items() if k != "turns"},
        "part1_routing": part1,
        "part2_3arm": part2,
    }
    return report, packets_cache


def main(argv: list[str] | None = None) -> int:
    parser = build_arg_parser()
    args = parser.parse_args(argv)
    if args.enable_thinking and args.thinking_budget <= 0:
        parser.error("--thinking-budget must be positive when thinking is enabled")
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    output_dir = Path(args.output_dir) if args.output_dir else (DEFAULT_OUTPUT_ROOT / f"12b-hybrid-v2-{stamp}")
    packets_cache_path = Path(args.packets_cache) if args.packets_cache else (output_dir / "deepseek_packets.json")

    if args.offline_check:
        report, packets_cache = run_offline_check(profile_source=args.profile_source)
    else:
        report, packets_cache = asyncio.run(_run_live(args, output_dir))

    pkt_path, json_path, md_path = save_v2_outputs(
        report,
        packets_cache,
        output_dir,
        packets_cache_path=packets_cache_path,
        write_packets_cache=not args.reuse_packets,
    )
    pf = report["deepseek_prefetch"]
    p1s = report["part1_routing"]["summary"]
    p2s = report["part2_3arm"]["summary"]
    print(
        f"[v2-hybrid] mode={report['mode']} | prefetch_wall={pf['parallel_wall_clock_ms']}ms "
        f"(sum={pf['sum_turn_elapsed_ms']}ms, {pf['parallel_speedup_ratio']}x)"
    )
    print(
        f"[v2-hybrid] Part1 (20 cases): v1_pure_12b={p1s['v1_pure_12b']['correct_vs_v2_target']}/20 | "
        f"v2_hybrid={p1s['v2_hybrid']['correct']}/20"
    )
    print(
        f"[v2-hybrid] Part2 (16 turns): "
        f"A(Pure12B)={p2s['arm_a_pure_12b']['hard_gate_passed']}/16 ({_fmt_ms(p2s['arm_a_pure_12b']['avg_elapsed_ms'])}) | "
        f"B(v2Hybrid)={p2s['arm_b_v2_hybrid']['hard_gate_passed']}/16 ({_fmt_ms(p2s['arm_b_v2_hybrid']['avg_elapsed_ms'])}, "
        f"fast={p2s['arm_b_v2_hybrid']['fast_path_turns']}/16) | "
        f"C(FullDual)={p2s['arm_c_full_dual']['hard_gate_passed']}/16 ({_fmt_ms(p2s['arm_c_full_dual']['avg_elapsed_ms'])})"
    )
    print(f"[v2-hybrid] Packets:  {pkt_path}")
    print(f"[v2-hybrid] JSON:     {json_path}")
    print(f"[v2-hybrid] Markdown: {md_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
