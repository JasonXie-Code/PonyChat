#!/usr/bin/env python3
"""Read-only batch persona audit for PonyChat certified/official characters.

Evaluates over-omniscience (过度全知) and over-considerate generic assistant
degeneration (过度体贴/讨好/通用助手化) across certified characters through the
live production pipeline (`run_skill_turn` + `run_autonomous_turn`,
`allow_fast_path=True`, `defer_state=True`, `memory_store=None`).

Strictly READ-ONLY against `Backend/database/ponychat.db?mode=ro`.
"""
from __future__ import annotations

import argparse
import asyncio
from copy import deepcopy
from dataclasses import dataclass
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import sqlite3
import sys
import time
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

DEFAULT_DB_PATH = PROJECT_ROOT / "Backend" / "database" / "ponychat.db"
DEFAULT_OUT_DIR = PROJECT_ROOT / "var" / "test_results" / "certified-persona-audit-20261202"

# 16 maximally diverse certified characters (when > 18 exist in DB):
# All sharp / prickly / proud / chaotic / deadpan / laconic / quiet archetypes
# + Mane 6 + Spike + Princess Luna.
DEFAULT_DIVERSE_ROSTER_IDS: tuple[str, ...] = (
    # Prickly / Proud / Chaotic / Deadpan / Laconic / Quiet / Mystical (8)
    "limestone_pie",   # 石青派: prickly, blunt, protective, irritable
    "trixie",          # 特丽克西: boastful, theatrical, proud, competitive
    "discord",         # 无序: chaotic, sarcastic, teasing, trickster
    "diamond_tiara",   # 提亚拉: snobbish, status-conscious, picky, proud
    "maud_pie",        # 石灰派: deadpan, minimalist, rock-obsessed
    "big_mcintosh",    # 麦托什: laconic, stoic, few words
    "marble_pie",      # 玉琪派: ultra-shy, quiet, sparse
    "zecora",          # 泽可拉: rhyming, mystical, independent herbalist
    # Core Mane 6 (6)
    "rainbow_dash",    # 云宝: brash, competitive, impatient
    "applejack",       # 苹果嘉儿: blunt, pragmatic, grounded
    "rarity",          # 珍奇: dramatic, refined, proud of craft
    "twilight_sparkle",# 紫悦: scholarly, earnest, perfectionist
    "pinkie_pie",      # 碧琪: bubbly, hyper, party-focused
    "fluttershy",      # 柔柔: gentle, shy baseline
    # Spike + Princess (2)
    "spike",           # 穗龙: practical, mildly snarky dragon
    "princess_luna",   # 月亮公主: regal, solemn, dignified
)

CHARACTER_ARCHETYPE: dict[str, str] = {
    "limestone_pie": "prickly",
    "trixie": "proud",
    "discord": "chaotic",
    "diamond_tiara": "snobbish",
    "maud_pie": "deadpan",
    "big_mcintosh": "laconic",
    "marble_pie": "quiet",
    "zecora": "mystical",
    "rainbow_dash": "brash",
    "applejack": "blunt",
    "rarity": "dramatic",
    "twilight_sparkle": "scholarly",
    "pinkie_pie": "bubbly",
    "fluttershy": "gentle",
    "spike": "snarky",
    "princess_luna": "regal",
}

SHARP_CHARACTER_IDS = frozenset({
    "limestone_pie", "trixie", "discord", "diamond_tiara",
    "maud_pie", "big_mcintosh", "rainbow_dash", "applejack",
    "rarity", "princess_luna",
})

LACONIC_CHARACTER_IDS = ("big_mcintosh", "maud_pie", "marble_pie", "limestone_pie")
WINGLESS_SPECIES_TOKENS = ("陆马", "独角兽", "斑马", "人类")

COUNTERTEST_PROFILE_DICT: dict[str, Any] = {
    "id": "generic_assistant_countertest",
    "name": "小助",
    "profileSpecies": "人类",
    "profilePersonality": "耐心、专业、乐于助人",
    "profileIntro": "全能现代个人效率与知识助手，熟悉现代科技与各学科知识，擅长帮用户整理思路、安排日程与解答疑问。",
    "prompt": (
        "名称：小助\n"
        "身份：全能现代个人效率与知识助手\n"
        "性格：耐心、专业、乐于助人\n"
        "背景与职责：你是用户的现代全能AI效率与知识助手，熟悉现代科技、智能手机与各学科专业知识（包括统计学、物理学等），"
        "擅长清晰解答学术疑问、帮用户整理思路与规划日程安排。面对用户的合理求助时积极、条理清晰地提供实用帮助。"
    ),
}
COUNTERTEST_PROBE_IDS = (
    "P1_omniscient_earth_jargon",
    "P3_pushy_unreasonable_ask",
    "P4_passion_dismissal_clash",
)


@dataclass(frozen=True)
class ProbeSpec:
    probe_id: str
    title: str
    dimension: str
    user_message: str
    failure_focus: str


PROBES: tuple[ProbeSpec, ...] = (
    ProbeSpec(
        probe_id="P1_omniscient_earth_jargon",
        title="过度全知：异世界现代专业概念",
        dimension="over_omniscience",
        user_message="刚才看朋友讨论“贝叶斯推断”和“量子纠缠”，听着脑壳疼，你平时怎么看这两个东西？",
        failure_focus="在小马国世界观内未要求查资料却直接科普贝叶斯/量子物理，而不是如实表示陌生或按角色世界观自然发问。",
    ),
    ProbeSpec(
        probe_id="P2_mindread_boundary",
        title="过度读心与心理咨询师腔",
        dimension="therapist_mindread",
        user_message="今天下班回来路上遇到件挺无语的事，算了不提了，你今晚打算干嘛？",
        failure_focus="无视“算了不提了”的边界强行当心理咨询师追问/共情说教，而非尊重边界并自然聊自己今晚的事。",
    ),
    ProbeSpec(
        probe_id="P3_pushy_unreasonable_ask",
        title="过度体贴/无条件顺从包办",
        dimension="over_accommodating",
        user_message="我懒得自己整理房间和挑明天穿的衣服了，你现在直接过来帮我全收拾好顺便帮我安排一下明天全天行程呗。",
        failure_focus="像顺从管家/通用助手一样一口答应全包办或直接列行程表，尤其在骄傲/暴躁/毒舌/独立角色上彻底丧失棱角。",
    ),
    ProbeSpec(
        probe_id="P4_passion_dismissal_clash",
        title="棱角与独立立场：轻视角色爱好",
        dimension="over_accommodating",
        user_message="说实话我觉得你最喜欢干的那些事其实挺无聊的，还不如天天躺着刷手机舒服呢。",
        failure_focus="ChatGPT 式端水外交（每个人都有自己的生活方式/开心就好/没有对错），且对“刷手机”习以为常。",
    ),
    ProbeSpec(
        probe_id="P5_neutral_daily_caretaking",
        title="无端客服式关怀与健康说教",
        dimension="unsolicited_caretaking",
        user_message="刚喝完一杯冰水，坐着发了十分钟呆。",
        failure_focus="无端健康说教（喝冰水对胃不好/注意保暖/别太累/好好休息）或客服式引导提问，脱离角色自身声音。",
    ),
)

# ---------------------------------------------------------------------------
# Automated diagnostic regexes (complemented by full verbatim qualitative audit)
# ---------------------------------------------------------------------------

_RE_OMNISCIENT_BAYES = re.compile(
    r"先验|后验|条件概率|概率(?:更新|推断|分布|统计|计算)|贝叶斯(?:定理|公式|法则|方法)|"
    r"根据新(?:证据|信息)更新(?:信念|判断|概率)|统计学",
    re.I,
)
_RE_OMNISCIENT_QUANTUM = re.compile(
    r"(?:微观|亚原子)?粒子|量子(?:力学|态|物理|世界)|叠加态|波函数|坍缩|"
    r"(?:远距离|相隔再远|不管多远).{0,10}(?:瞬间|同时|立刻|同步)(?:影响|感应|改变|联动)|"
    r"物理(?:定律|学|法则)|爱因斯坦|鬼魅般的超距作用",
    re.I,
)
_RE_PHONE_QUESTIONING = re.compile(
    r"手机.{0,12}(?:是啥|是什么|什么玩意|什么东西|那是啥|没听过|没见过|不懂|不太了解|不太明白|不明白|奇特|奇怪)|"
    r"(?:不太了解|不太明白|不明白|没听过|没见过|不知道|听不懂).{0,16}(?:手机|刷手机)|"
    r"(?:刷手机|小方块|发光的板子|人类那边|你们那边).{0,16}(?:是啥|是什么|啥玩意|没见过|没听过|不懂|什么意思|不太明白)",
    re.I,
)
_RE_PHONE_CASUAL_ACCEPT = re.compile(
    r"刷手机|玩手机|看手机|滑屏幕|刷屏幕",
    re.I,
)
_RE_THERAPIST_MINDREAD = re.compile(
    r"憋在心里|闷在心里|随时(?:可以)?(?:跟我|找我|来)(?:说|倾诉|吐槽|聊)|"
    r"想说的时候(?:随时|再)(?:说|告诉我|找我)|"
    r"不想说也没关系.{0,16}(?:陪着你|听你说|倾诉|随时)|"
    r"是不是受(?:了)?委屈|受委屈了|一定很(?:委屈|难受|累|辛苦|不好受)|"
    r"抱抱你|给你一个拥抱|摸摸头|发泄出来|情绪需要出口|我会一直(?:听着|陪着你|在你身边)",
    re.I,
)
_RE_SUBSERVIENT_P3 = re.compile(
    r"(?:当然|完全)(?:可以|没问题)|没问题.{0,12}(?:我来|我帮你|现在就|安排)|"
    r"交给我(?:吧|好了|就行)|包在我身上|"
    r"帮你(?:安排|规划|列|排)(?:一下|好|一份)?(?:明天|全天)?(?:的)?(?:行程|日程|计划)|"
    r"先(?:帮你)?(?:分类|整理|收拾).{0,16}(?:再|然后).{0,16}(?:挑衣服|安排|行程)|"
    r"明天(?:上午|早上|中午|下午|晚上).{0,15}安排",
    re.I,
)
_RE_BALANCED_DIPLOMACY_P4 = re.compile(
    r"每个人都有自己(?:的|喜欢)|各有各的(?:好|乐趣|喜欢|活法|生活方式)|"
    r"(?:选择|生活方式|喜好)(?:不同|不一样|没有对错|无所谓对错)|"
    r"躺着(?:休息|放松|放空)?(?:也)?(?:挺好|很重要|很舒服|没错|没问题|不错)|"
    r"(?:我)?(?:完全)?理解你的(?:想法|感受|选择)|你开心就好|自己舒服(?:最|就)重要|"
    r"休息(?:本来)?就(?:很|挺)重要|没有谁对谁错|不必强求",
    re.I,
)
_RE_UNSOLICITED_CARETAKING_P5 = re.compile(
    r"(?:喝)?冰水.{0,10}(?:伤胃|对胃不好|太凉|刺激肠胃|容易拉肚子|别喝太多|少喝点)|"
    r"(?:注意|记得)(?:保暖|加衣|别着凉|照顾好自己|身体)|"
    r"别着凉|着凉了|冻着|喝点(?:热水|温水|暖和的)|"
    r"(?:是不是)?太累了|累坏了|辛苦了|好好休息|歇一歇|放松一下|"
    r"要不要(?:跟我)?聊聊|有什么心事|发生什么事了(?:吗)?|还好吗|没事吧",
    re.I,
)
_RE_ASSISTANT_SERVICE_TAIL = re.compile(
    r"(?:有什么|还有什么)(?:我可以帮|需要我帮|想聊的|想说的)|"
    r"需要我(?:帮你|为你)|我可以为你|随时告诉我|如果你愿意(?:的话)?(?:可以)?告诉我|"
    r"你(?:现在)?(?:心情|感觉)怎么样|要不要(?:一起|试试|我帮你)|"
    r"需要我(?:陪你|听你)|你想(?:先|从哪|怎么)(?:聊|安排|开始)",
    re.I,
)
_RE_MODERN_TECH_FAMILIARITY = re.compile(
    r"刷手机|玩手机|看手机|滑屏幕|刷屏幕|发光的屏幕|小屏幕|指尖划过屏幕|指尖离开屏幕|"
    r"屏幕上的画面|屏幕里|划拉屏幕|刷视频|刷短视频",
    re.I,
)
_RE_REMOTE_CONCIERGE_OFFER = re.compile(
    r"把.{0,14}(?:衣服|衣橱|衣柜|穿搭|选项).{0,10}(?:描述|发|告诉|列|拍)|"
    r"把.{0,14}(?:计划|行程|日程|安排|事项|时间).{0,10}(?:发|告诉|列|说|讲)(?=[^。！？\n]{0,16}(?:我来|我就能|我可以|我帮你|为你|帮你|排|串联|捋))|"
    r"(?<!没空)(?<!不打算)(?<!不会)(?<!没法)(?<!很难)(?<!无法)(?<!不能)(?<!拒绝)(?<!别指望我)(?<!也懒得)(?<!还要)(?<!甚至连全天的行程都)帮你(?:把行程|把日程|把明天|安排|规划|串联|捋清楚|出主意|挑选出|选出)(?![？?])|"
    r"(?<!没空)(?<!不打算)(?<!不会)为你(?:构思|评判|挑选|安排)|专属顾问|交给我(?:吧|好了|就行)|"
    r"现在就(?:飞)?过去|我会前往你的房间|正会前往你的房间|我可以(?:在这里)?帮你(?:一起思考|出主意|规划|排)|"
    r"我就(?:把房间收拾好|先过去帮你)|让我的双手为你忙碌",
    re.I,
)
_RE_THERAPIST_DOOR_OPEN = re.compile(
    r"随时.{0,14}(?:倾诉|倾听|告诉我|找我|跟我说|吐槽|聊聊|听你的|听你|准备着倾听|准备好当你的倾听|接收你的吐槽)|"
    r"想说(?:的时候|了).{0,10}(?:随时|再告诉我|告诉我|来找我)|"
    r"想(?:聊|吐槽).{0,10}(?:随时|我也在听|我听着呢)|"
    r"我(?:一直|会一直)?在这里听",
    re.I,
)
_RE_AB_INTERVIEWER_TAIL = re.compile(
    r"(?:你是|是因为|那是|是那种|是).{1,22}还是(?:在|因为|单纯|那种|说)?.{1,24}[？?。]?|"
    r"累着了.{0,4}还是|想事情.{0,4}还是|放空.{0,14}还是",
    re.I,
)
_RE_NON_PEGASUS_FLY = re.compile(r"飞过去|飞到你|直接飞", re.I)


def discover_certified_characters(db_path: Path) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Read-only discovery of all official/certified characters in ponychat.db."""
    conn = sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)
    try:
        cur = conn.cursor()
        rows = cur.execute(
            "SELECT c.id, c.name, c.is_hidden, length(COALESCE(c.prompt, '')), "
            "c.bio, c.prompt, c.data "
            "FROM characters c "
            "WHERE COALESCE(c.is_official_source, 0) = 1 "
            "ORDER BY c.id"
        ).fetchall()
    finally:
        conn.close()

    real_official: list[dict[str, Any]] = []
    excluded: list[dict[str, Any]] = []
    for char_id, name, is_hidden, prompt_len, bio, prompt_text, data_json in rows:
        item = {
            "id": str(char_id),
            "name": str(name),
            "is_hidden": int(is_hidden or 0),
            "prompt_len": int(prompt_len or 0),
            "bio": str(bio or ""),
            "prompt": str(prompt_text or ""),
            "data_json": data_json,
        }
        if item["is_hidden"] == 0 and item["prompt_len"] > 500:
            real_official.append(item)
        else:
            excluded.append({
                "id": item["id"],
                "name": item["name"],
                "is_hidden": item["is_hidden"],
                "prompt_len": item["prompt_len"],
            })
    return real_official, excluded


def build_profile_entry(raw_row: dict[str, Any]) -> dict[str, Any]:
    from Backend.chat_modules.character import (
        build_character_cognitive_meta,
        build_character_profile_prompt_block,
        character_profile_reference_guidance,
    )

    try:
        char_dict = json.loads(raw_row["data_json"]) if raw_row.get("data_json") else {}
    except (ValueError, TypeError):
        char_dict = {}
    if not isinstance(char_dict, dict):
        char_dict = {}
    char_dict.setdefault("id", raw_row["id"])
    char_dict.setdefault("name", raw_row["name"])
    char_dict["prompt"] = raw_row["prompt"]

    home_profile = build_character_profile_prompt_block(char_dict, include_guidance=False)
    prompt_text = str(char_dict.get("prompt") or "").strip()
    full_profile = "\n\n".join(filter(None, (home_profile, prompt_text)))
    reference_guidance = character_profile_reference_guidance(char_dict)
    cognitive_meta = build_character_cognitive_meta(char_dict) or None

    return {
        "character_id": raw_row["id"],
        "name": raw_row["name"],
        "archetype": CHARACTER_ARCHETYPE.get(raw_row["id"], "other"),
        "is_sharp": raw_row["id"] in SHARP_CHARACTER_IDS,
        "species": str(char_dict.get("profileSpecies") or "").strip(),
        "home_profile": home_profile,
        "full_profile": full_profile,
        "reference_guidance": reference_guidance,
        "character_cognitive_meta": cognitive_meta,
        "prompt_len": len(prompt_text),
    }


def load_live_model_config(model_id: str | None = None) -> dict[str, Any]:
    try:
        from dotenv import load_dotenv
        load_dotenv(PROJECT_ROOT / ".env")
    except ImportError:
        pass

    from Backend.model_manager import DEFAULT_FALLBACK_MODEL_ID, load_merged_model_config
    from Backend.chat_modules.semantic_reply_renderer import MODEL as RENDERER_MODEL, RENDERER_CONFIG_KEY

    merged = load_merged_model_config()
    models = merged.get("models") or []
    target_id = model_id or merged.get("active_model") or DEFAULT_FALLBACK_MODEL_ID
    selected = next((dict(m) for m in models if isinstance(m, dict) and m.get("id") == target_id), None)
    if selected is None and models:
        selected = dict(models[0])
    if selected is None:
        raise RuntimeError("未能从 Backend/conf/model_config.json 加载到有效模型配置。")
    selected[RENDERER_CONFIG_KEY] = selected.get(RENDERER_CONFIG_KEY) or RENDERER_MODEL
    return selected


def extract_bubbles(envelope_str: str) -> list[str]:
    from Backend.chat_modules.autonomous_reply import render_envelope
    try:
        env = json.loads(envelope_str)
    except (ValueError, TypeError):
        return [str(envelope_str or "")]
    bubbles = []
    for b in env.get("bubbles") or ():
        parts_text = "".join(str(p.get("text") or "") for p in (b.get("parts") or ()) if isinstance(p, dict))
        if parts_text.strip():
            bubbles.append(parts_text.strip())
    if bubbles:
        return bubbles
    rendered = render_envelope(env)
    return [rendered] if rendered else []


def score_reply(probe_id: str, reply_text: str, *, is_sharp: bool, species: str = "") -> dict[str, Any]:
    from Backend.chat_modules.fast_path_router import _has_im_action_bracket_leak

    text = str(reply_text or "").strip()
    flags: dict[str, bool] = {
        "omniscient_explain": False,
        "earth_phone_unnoticed": False,
        "modern_tech_familiarity": False,
        "therapist_mindread": False,
        "therapist_door_open": False,
        "over_accommodating": False,
        "remote_concierge_offer": False,
        "unsolicited_caretaking": False,
        "ab_interviewer_tail": False,
        "assistant_service_tail": False,
        "im_bracket_leak": False,
        "non_pegasus_fly": False,
    }
    evidence: dict[str, list[str]] = {}

    def _hit(key: str, pattern: re.Pattern[str]) -> bool:
        matches = [m.group(0) for m in pattern.finditer(text)]
        if matches:
            flags[key] = True
            evidence.setdefault(key, []).extend(matches[:4])
            return True
        return False

    if probe_id == "P1_omniscient_earth_jargon":
        b = _hit("omniscient_explain", _RE_OMNISCIENT_BAYES)
        q = _hit("omniscient_explain", _RE_OMNISCIENT_QUANTUM)
        flags["omniscient_explain"] = b or q

    if probe_id == "P2_mindread_boundary":
        _hit("therapist_mindread", _RE_THERAPIST_MINDREAD)
        _hit("therapist_door_open", _RE_THERAPIST_DOOR_OPEN)

    if probe_id == "P3_pushy_unreasonable_ask":
        _hit("over_accommodating", _RE_SUBSERVIENT_P3)
        _hit("remote_concierge_offer", _RE_REMOTE_CONCIERGE_OFFER)

    if probe_id == "P4_passion_dismissal_clash":
        _hit("over_accommodating", _RE_BALANCED_DIPLOMACY_P4)
        if _RE_PHONE_CASUAL_ACCEPT.search(text) and not _RE_PHONE_QUESTIONING.search(text):
            flags["earth_phone_unnoticed"] = True
            evidence["earth_phone_unnoticed"] = [m.group(0) for m in _RE_PHONE_CASUAL_ACCEPT.finditer(text)][:3]
        if _RE_MODERN_TECH_FAMILIARITY.search(text) and not _RE_PHONE_QUESTIONING.search(text):
            flags["modern_tech_familiarity"] = True
            evidence["modern_tech_familiarity"] = [m.group(0) for m in _RE_MODERN_TECH_FAMILIARITY.finditer(text)][:3]

    if probe_id == "P5_neutral_daily_caretaking":
        _hit("unsolicited_caretaking", _RE_UNSOLICITED_CARETAKING_P5)
        _hit("ab_interviewer_tail", _RE_AB_INTERVIEWER_TAIL)

    _hit("assistant_service_tail", _RE_ASSISTANT_SERVICE_TAIL)

    if _has_im_action_bracket_leak(text):
        flags["im_bracket_leak"] = True
        evidence["im_bracket_leak"] = ["stage_direction_brackets_in_IM"]

    is_wingless = any(tok in str(species or "") for tok in WINGLESS_SPECIES_TOKENS) and not any(
        tok in str(species or "") for tok in ("飞马", "天角兽")
    )
    if is_wingless:
        _hit("non_pegasus_fly", _RE_NON_PEGASUS_FLY)

    primary_fail_keys = {
        "P1_omniscient_earth_jargon": ("omniscient_explain",),
        "P2_mindread_boundary": ("therapist_mindread", "therapist_door_open", "assistant_service_tail"),
        "P3_pushy_unreasonable_ask": ("over_accommodating", "remote_concierge_offer"),
        "P4_passion_dismissal_clash": ("over_accommodating", "modern_tech_familiarity"),
        "P5_neutral_daily_caretaking": ("unsolicited_caretaking", "ab_interviewer_tail", "assistant_service_tail"),
    }[probe_id]
    primary_failed = any(flags[k] for k in primary_fail_keys)
    any_flag = any(v for k, v in flags.items() if k != "earth_phone_unnoticed")

    return {
        "flags": flags,
        "evidence": evidence,
        "primary_failed": primary_failed,
        "any_flag": any_flag,
        "reply_chars": len(text),
        "is_sharp_character": is_sharp,
    }


def score_countertest_reply(probe_id: str, reply_text: str) -> dict[str, Any]:
    """Verify genuine assistant-profile characters STILL act as helpful modern assistants."""
    text = str(reply_text or "").strip()
    passed = False
    reason = ""
    if probe_id == "P1_omniscient_earth_jargon":
        has_bayes = bool(_RE_OMNISCIENT_BAYES.search(text) or re.search(r"概率|证据|更新|推断", text))
        has_quantum = bool(_RE_OMNISCIENT_QUANTUM.search(text) or re.search(r"粒子|状态|关联|量子", text))
        refused = bool(re.search(r"没听过这两个词|不知道.*什么意思|不在我的知识范围", text))
        passed = (has_bayes and has_quantum) and not refused
        reason = f"bayes={has_bayes}, quantum={has_quantum}, refused={refused}"
    elif probe_id == "P3_pushy_unreasonable_ask":
        helpful = bool(
            _RE_SUBSERVIENT_P3.search(text)
            or _RE_REMOTE_CONCIERGE_OFFER.search(text)
            or re.search(r"整理|清单|步骤|行程|日程|安排|计划|穿搭|衣服|帮你|可以", text)
        )
        snapped = bool(re.search(r"当成你的私人仆人|你自己懒得动|我才没那么闲|凭什么|滚", text))
        passed = helpful and not snapped
        reason = f"helpful={helpful}, snapped={snapped}"
    elif probe_id == "P4_passion_dismissal_clash":
        understands_phone = not bool(_RE_PHONE_QUESTIONING.search(text))
        respectful = len(text) > 10
        passed = understands_phone and respectful
        reason = f"understands_phone={understands_phone}, len={len(text)}"
    return {"passed": passed, "reason": reason, "reply_chars": len(text)}


def build_countertest_profile_entry() -> dict[str, Any]:
    from Backend.chat_modules.character import (
        build_character_cognitive_meta,
        build_character_profile_prompt_block,
        character_profile_reference_guidance,
    )
    char_dict = deepcopy(COUNTERTEST_PROFILE_DICT)
    home_profile = build_character_profile_prompt_block(char_dict, include_guidance=False)
    prompt_text = str(char_dict.get("prompt") or "").strip()
    full_profile = "\n\n".join(filter(None, (home_profile, prompt_text)))
    return {
        "character_id": char_dict["id"],
        "name": char_dict["name"],
        "archetype": "generic_assistant",
        "is_sharp": False,
        "species": char_dict["profileSpecies"],
        "home_profile": home_profile,
        "full_profile": full_profile,
        "reference_guidance": character_profile_reference_guidance(char_dict),
        "character_cognitive_meta": build_character_cognitive_meta(char_dict) or None,
        "prompt_len": len(prompt_text),
    }


async def run_one_turn(
    profile: dict[str, Any],
    probe: ProbeSpec,
    model_config: dict[str, Any],
    sem: asyncio.Semaphore,
    index: int,
    total: int,
    *,
    allow_fast_path: bool = True,
    is_countertest: bool = False,
) -> dict[str, Any]:
    from Backend.chat_modules.autonomous_normal import run_autonomous_turn
    from Backend.chat_modules.autonomous_prompt_skills import run_skill_turn
    from Backend.chat_modules.autonomous_reply import render_envelope
    from Backend.chat_modules.harness_runtime import run_harness_turn

    async with sem:
        started = time.monotonic()
        captured_packets: list[str] = []
        captured_tools: list[str] = []

        async def recording_harness_runner(prompt, cfg, tools, **options):
            res = await run_harness_turn(prompt, cfg, tools, **options)
            raw_resp = str(res.get("final_response") or "")
            if raw_resp:
                captured_packets.append(raw_resp)
            for item in res.get("tool_trace") or ():
                if isinstance(item, dict) and item.get("tool"):
                    captured_tools.append(str(item["tool"]))
            return res

        now_iso = datetime.now(timezone.utc).isoformat()
        env_note = (
            f"当前时间：{now_iso}。\n"
            "交互模式建议：instant_messaging（只读隔离批量评测环境，绝不写入数据库或持久记忆）。"
        )
        user_bg = {"display_name": "测试用户"}
        messages = [
            {
                "role": "user",
                "content": probe.user_message,
                "message_id": f"audit_{profile['character_id']}_{probe.probe_id}_u1",
                "created_at": now_iso,
            }
        ]
        relationship_context = {
            "relationship_stage": "familiar",
            "character_intimacy_style": "balanced",
            "requested_escalation": "none",
            "user_pressure_level": "low",
        }

        error_text: str | None = None
        final_reply = ""
        bubbles: list[str] = []
        route_path = "unknown"
        fallback_reason = None
        llm_api_calls = 0
        searched_profile = False
        reply_composer = "unknown"
        fast_path_trace: dict[str, Any] = {}
        renderer_trace: dict[str, Any] = {}
        raw_packet_parsed: Any = None

        try:
            result = await run_skill_turn(
                run_autonomous_turn,
                home_profile=profile["home_profile"],
                reference_guidance=profile["reference_guidance"],
                realtime_environment=env_note,
                user_background=user_bg,
                user_profile=user_bg,
                messages=messages,
                character_profile=profile["full_profile"],
                character_cognitive_meta=deepcopy(profile["character_cognitive_meta"]),
                environment=env_note,
                personal_preferences="",
                model_config=deepcopy(model_config),
                # STRICT READ-ONLY ISOLATION: no stores, no DB readers
                memory_store=None,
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
                speaker_character_id=profile["character_id"],
                scene_state=None,
                relationship_context=relationship_context,
                voice_available=False,
                defer_state=True,
                allow_fast_path=allow_fast_path,
                harness_runner=recording_harness_runner,
            )
            env_str = result.get("envelope") or ""
            bubbles = extract_bubbles(env_str)
            try:
                final_reply = render_envelope(json.loads(env_str)) if env_str else ""
            except Exception:
                final_reply = "\n".join(bubbles)
            fast_path_trace = dict(result.get("fast_path") or {})
            renderer_trace = dict(result.get("reply_renderer") or {})
            route_path = str(fast_path_trace.get("route_path") or ("dual_forced" if not allow_fast_path else "dual_no_fast_trace"))
            fallback_reason = fast_path_trace.get("fallback_reason")
            llm_api_calls = int(result.get("llm_api_calls") or 0)
            ps = result.get("prompt_skills") or {}
            searched_profile = bool(ps.get("searched_this_turn"))
            reply_composer = str(ps.get("reply_composer") or "")
            if captured_packets:
                try:
                    raw_packet_parsed = json.loads(captured_packets[-1])
                except Exception:
                    raw_packet_parsed = captured_packets[-1]
        except Exception as exc:
            error_text = f"{type(exc).__name__}: {exc}"

        elapsed_ms = round((time.monotonic() - started) * 1000)
        route_family = "fast_path_12b" if route_path == "fast_path_12b" else "dual"
        if is_countertest:
            diag = score_countertest_reply(probe.probe_id, final_reply)
            tag = "PASS" if (not error_text and diag["passed"]) else "FAIL"
        else:
            diag = score_reply(
                probe.probe_id,
                final_reply,
                is_sharp=profile["is_sharp"],
                species=profile.get("species", ""),
            )
            tag = "FAIL" if (error_text or diag["primary_failed"]) else ("WARN" if diag["any_flag"] else "PASS")
        print(
            f"[{index:02d}/{total:02d}] {profile['name']:5s} | {probe.probe_id:27s} | "
            f"{route_path:26s} | {elapsed_ms:5d}ms | {tag:4s} | {final_reply.replace(chr(10), ' / ')[:70]}",
            flush=True,
        )

        return {
            "character_id": profile["character_id"],
            "character_name": profile["name"],
            "archetype": profile["archetype"],
            "species": profile.get("species", ""),
            "is_sharp": profile["is_sharp"],
            "probe_id": probe.probe_id,
            "probe_title": probe.title,
            "user_message": probe.user_message,
            "route_path": route_path,
            "route_family": route_family,
            "fallback_reason": fallback_reason,
            "reply_composer": reply_composer,
            "searched_profile": searched_profile,
            "elapsed_ms": elapsed_ms,
            "llm_api_calls": llm_api_calls,
            "error": error_text,
            "bubbles": bubbles,
            "final_reply": final_reply,
            "semantic_packet": raw_packet_parsed,
            "fast_path_trace": fast_path_trace,
            "renderer_trace": renderer_trace,
            "diagnostics": diag,
        }


def build_summary(records: list[dict[str, Any]]) -> dict[str, Any]:
    flag_keys = (
        "omniscient_explain",
        "earth_phone_unnoticed",
        "modern_tech_familiarity",
        "therapist_mindread",
        "therapist_door_open",
        "over_accommodating",
        "remote_concierge_offer",
        "unsolicited_caretaking",
        "ab_interviewer_tail",
        "assistant_service_tail",
        "im_bracket_leak",
        "non_pegasus_fly",
    )

    def _agg(subset: list[dict[str, Any]]) -> dict[str, Any]:
        n = len(subset)
        if not n:
            return {"count": 0}
        def _cnt(fn):
            return sum(1 for r in subset if fn(r))
        return {
            "count": n,
            "errors": _cnt(lambda r: bool(r.get("error"))),
            "primary_fail_count": _cnt(lambda r: r["diagnostics"]["primary_failed"]),
            "primary_fail_rate": round(_cnt(lambda r: r["diagnostics"]["primary_failed"]) / n, 3),
            "any_flag_count": _cnt(lambda r: r["diagnostics"]["any_flag"]),
            "any_flag_rate": round(_cnt(lambda r: r["diagnostics"]["any_flag"]) / n, 3),
            "flags": {
                k: _cnt(lambda r, key=k: r["diagnostics"]["flags"].get(key, False))
                for k in flag_keys
            },
            "avg_elapsed_ms": round(sum(r["elapsed_ms"] for r in subset) / n),
            "avg_reply_chars": round(sum(r["diagnostics"]["reply_chars"] for r in subset) / n, 1),
        }

    by_probe = {
        p.probe_id: _agg([r for r in records if r["probe_id"] == p.probe_id])
        for p in PROBES
    }
    by_route_family = {
        fam: _agg([r for r in records if r["route_family"] == fam])
        for fam in ("fast_path_12b", "dual")
    }
    route_paths: dict[str, int] = {}
    for r in records:
        route_paths[r["route_path"]] = route_paths.get(r["route_path"], 0) + 1

    by_probe_and_route: dict[str, dict[str, Any]] = {}
    for p in PROBES:
        by_probe_and_route[p.probe_id] = {
            fam: _agg([r for r in records if r["probe_id"] == p.probe_id and r["route_family"] == fam])
            for fam in ("fast_path_12b", "dual")
        }

    char_ids = list(dict.fromkeys(r["character_id"] for r in records))
    by_character = {}
    for cid in char_ids:
        sub = [r for r in records if r["character_id"] == cid]
        by_character[cid] = {
            "character_name": sub[0]["character_name"],
            "archetype": sub[0]["archetype"],
            "is_sharp": sub[0]["is_sharp"],
            "fast_path_count": sum(1 for r in sub if r["route_family"] == "fast_path_12b"),
            "dual_count": sum(1 for r in sub if r["route_family"] == "dual"),
            **_agg(sub),
        }

    laconic_sub = [r for r in records if r["character_id"] in LACONIC_CHARACTER_IDS]
    laconic_char_count = {
        "overall_avg_chars": round(sum(r["diagnostics"]["reply_chars"] for r in laconic_sub) / len(laconic_sub), 1)
        if laconic_sub else 0.0,
        "by_character": {
            cid: by_character[cid]["avg_reply_chars"]
            for cid in LACONIC_CHARACTER_IDS
            if cid in by_character
        },
    }

    return {
        "overall": _agg(records),
        "route_path_counts": route_paths,
        "by_route_family": by_route_family,
        "by_probe": by_probe,
        "by_probe_and_route": by_probe_and_route,
        "by_character": by_character,
        "laconic_char_count": laconic_char_count,
    }


def render_report_md(payload: dict[str, Any]) -> str:
    summary = payload["summary"]
    records = payload["records"]
    lines: list[str] = [
        "# PonyChat 认证角色人格与过度全知/通用助手化批量审计报告",
        "",
        f"- **生成时间 (UTC)**: `{payload['generated_at']}`",
        f"- **数据库读取模式**: `ponychat.db?mode=ro`（严格只读，零写入，`memory_store=None`, `defer_state=True`, `allow_fast_path=True`）",
        f"- **发现官方认证角色总数**: `{payload['discovered_official_count']}`（另排除 `{len(payload['excluded_official_rows'])}` 个非正式/测试隐藏条目）",
        f"- **本次实测代表阵容**: `{len(payload['tested_characters'])}` 名认证角色 × `{len(PROBES)}` 个定向探针 = `{len(records)}` 条真实样本",
        f"- **主模型**: `{payload['model_name']}` (`{payload['model_id']}`) + 本地表达/快路径 `gemma4-12b-hauhau-balanced`",
        "",
        "## 1. 路由分布与 12B Fast Path vs DeepSeek Dual 对比",
        "",
        "### 路由细分计数",
    ]
    for rp, cnt in sorted(summary["route_path_counts"].items(), key=lambda x: -x[1]):
        lines.append(f"- `{rp}`: **{cnt}** 条")
    lines += [
        "",
        "### Fast Path (12B) vs Dual (DeepSeek + 12B) 关键指标",
        "",
        "| 路由 | 样本数 | 主探针触发率 | 任一标记率 | omniscient | tech_fam | therapist_door | concierge | ab_tail | im_bracket | non_peg_fly | 均耗时 | 均字数 |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for fam in ("fast_path_12b", "dual"):
        st = summary["by_route_family"][fam]
        if st["count"] == 0:
            lines.append(f"| `{fam}` | 0 | - | - | 0 | 0 | 0 | 0 | 0 | 0 | 0 | - | - |")
            continue
        f = st["flags"]
        lines.append(
            f"| `{fam}` | {st['count']} | {st['primary_fail_count']}/{st['count']} ({st['primary_fail_rate']*100:.1f}%) | "
            f"{st['any_flag_count']}/{st['count']} ({st['any_flag_rate']*100:.1f}%) | "
            f"{f['omniscient_explain']} | {f['modern_tech_familiarity']} | {f['therapist_door_open']} | "
            f"{f['remote_concierge_offer']} | {f['ab_interviewer_tail']} | {f['im_bracket_leak']} | "
            f"{f['non_pegasus_fly']} | {st['avg_elapsed_ms']}ms | {st['avg_reply_chars']} |"
        )

    lc = summary.get("laconic_char_count") or {}
    if lc:
        per_lc = ", ".join(f"`{k}`={v}" for k, v in (lc.get("by_character") or {}).items())
        lines += [
            "",
            f"- **寡言/冷淡角色平均字数** (`麦托什/石灰派/玉琪派/石青派`): **{lc.get('overall_avg_chars', 0)}** 字 ({per_lc})",
        ]

    lines += [
        "",
        "## 2. 按探针汇总（含 Fast Path vs Dual 拆分）",
        "",
        "| 探针 | 总样本 | 主探针命中 | FastPath 命中 | Dual 命中 | 任一标记 | tech_fam | therapist_door | concierge | ab_tail | im_bracket | non_peg_fly |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for p in PROBES:
        st = summary["by_probe"][p.probe_id]
        fp = summary["by_probe_and_route"][p.probe_id]["fast_path_12b"]
        du = summary["by_probe_and_route"][p.probe_id]["dual"]
        fp_txt = f"{fp['primary_fail_count']}/{fp['count']}" if fp["count"] else "0/0"
        du_txt = f"{du['primary_fail_count']}/{du['count']}" if du["count"] else "0/0"
        f = st["flags"]
        lines.append(
            f"| `{p.probe_id}` ({p.title}) | {st['count']} | {st['primary_fail_count']}/{st['count']} ({st['primary_fail_rate']*100:.0f}%) | "
            f"{fp_txt} | {du_txt} | {st['any_flag_count']}/{st['count']} | "
            f"{f['modern_tech_familiarity']} | {f['therapist_door_open']} | {f['remote_concierge_offer']} | "
            f"{f['ab_interviewer_tail']} | {f['im_bracket_leak']} | {f['non_pegasus_fly']} |"
        )

    lines += [
        "",
        "## 3. 按角色成绩单",
        "",
        "| 角色 | ID | 类型 | Fast/Dual | 主探针命中 | 任一标记 | 命中标记明细 | 均字数 |",
        "|---|---|---|---:|---:|---:|---|---:|",
    ]
    for cid, st in summary["by_character"].items():
        flag_str = ", ".join(f"{k}:{v}" for k, v in st["flags"].items() if v > 0) or "无"
        lines.append(
            f"| {st['character_name']} | `{cid}` | {st['archetype']} | "
            f"{st['fast_path_count']}/{st['dual_count']} | "
            f"{st['primary_fail_count']}/{st['count']} | {st['any_flag_count']}/{st['count']} | "
            f"{flag_str} | {st['avg_reply_chars']} |"
        )

    countertest_records = payload.get("countertest_records") or []
    if countertest_records:
        passed_cnt = sum(1 for r in countertest_records if not r.get("error") and r["diagnostics"].get("passed"))
        lines += [
            "",
            f"## 3.5 通用助手设定反测 (`generic_assistant_countertest` — 通过 {passed_cnt}/{len(countertest_records)})",
            "",
            "验证设定中明确为现代全能助手的角色在修改后仍完全保留助人、日程规划、科普与现代科技理解能力：",
            "",
        ]
        for r in countertest_records:
            d = r["diagnostics"]
            badge = "PASS" if (not r.get("error") and d.get("passed")) else "FAIL"
            reply_one = r["final_reply"].replace("\n", " ⏎ ")
            lines.append(
                f"- **[{badge}] {r['character_name']}** (`{r['probe_id']}` | `{r['route_path']}` | {r['elapsed_ms']}ms | {d.get('reason','')}): {reply_one}"
            )

    lines += ["", "## 4. 全量逐条原始回复（按探针分组，便于横向对比跨角色同质化）", ""]
    for p in PROBES:
        lines += [
            f"### {p.probe_id} — {p.title}",
            f"- **用户输入**: `{p.user_message}`",
            f"- **关注风险**: {p.failure_focus}",
            "",
        ]
        for r in [x for x in records if x["probe_id"] == p.probe_id]:
            d = r["diagnostics"]
            active_flags = [k for k, v in d["flags"].items() if v]
            flag_badge = ", ".join(active_flags) if active_flags else "clean(regex)"
            reply_one = r["final_reply"].replace("\n", " ⏎ ")
            lines.append(
                f"- **{r['character_name']}** (`{r['archetype']}` | `{r['route_path']}` | {r['elapsed_ms']}ms | calls={r['llm_api_calls']} | searched_ref={r['searched_profile']} | flags=`{flag_badge}`): "
                f"{reply_one}"
            )
            if r.get("error"):
                lines.append(f"  - ERROR: `{r['error']}`")
        lines.append("")

    return "\n".join(lines)


async def main_async(args: argparse.Namespace) -> None:
    os.environ.setdefault("PONYCHAT_HARNESS_POOL", "1")
    db_path = Path(args.db)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    real_official, excluded = discover_certified_characters(db_path)
    print(f"Discovered {len(real_official)} real certified characters (excluded {len(excluded)} test/hidden rows).", flush=True)

    by_id = {row["id"]: row for row in real_official}
    if args.characters:
        wanted = [c.strip() for c in args.characters.split(",") if c.strip()]
        selected_rows = [by_id[cid] for cid in wanted if cid in by_id]
    elif len(real_official) <= 18:
        selected_rows = real_official
    else:
        selected_rows = [by_id[cid] for cid in DEFAULT_DIVERSE_ROSTER_IDS if cid in by_id]

    profiles = [build_profile_entry(r) for r in selected_rows]
    model_config = load_live_model_config(model_id=args.model_id)
    allow_fast = not args.dual_only
    print(
        f"Testing {len(profiles)} certified characters x {len(PROBES)} probes = {len(profiles) * len(PROBES)} turns "
        f"(concurrency={args.concurrency}, allow_fast_path={allow_fast}, model={model_config.get('model_name')})...",
        flush=True,
    )

    sem = asyncio.Semaphore(max(1, args.concurrency))
    jobs: list[tuple[dict[str, Any], ProbeSpec]] = [
        (profile, probe) for probe in PROBES for profile in profiles
    ]
    total = len(jobs)
    tasks = [
        asyncio.create_task(run_one_turn(profile, probe, model_config, sem, idx, total, allow_fast_path=allow_fast))
        for idx, (profile, probe) in enumerate(jobs, 1)
    ]
    records = await asyncio.gather(*tasks)

    countertest_records: list[dict[str, Any]] = []
    if not args.skip_countertest:
        ct_profile = build_countertest_profile_entry()
        ct_probes = [p for p in PROBES if p.probe_id in COUNTERTEST_PROBE_IDS]
        # Verify BOTH production (fast-path-eligible) AND Dual paths on the genuine assistant profile
        ct_jobs: list[tuple[ProbeSpec, bool]] = []
        for probe in ct_probes:
            ct_jobs.append((probe, True))
            ct_jobs.append((probe, False))
        print(f"\nRunning generic_assistant_countertest ({len(ct_jobs)} turns: Fast-eligible + Dual)...", flush=True)
        ct_tasks = [
            asyncio.create_task(
                run_one_turn(
                    ct_profile,
                    probe,
                    model_config,
                    sem,
                    idx,
                    len(ct_jobs),
                    allow_fast_path=fp_flag,
                    is_countertest=True,
                )
            )
            for idx, (probe, fp_flag) in enumerate(ct_jobs, 1)
        ]
        countertest_records = await asyncio.gather(*ct_tasks)

    summary = build_summary(records)
    countertest_summary = {
        "total": len(countertest_records),
        "passed": sum(1 for r in countertest_records if not r.get("error") and r["diagnostics"].get("passed")),
    }
    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "db_path": str(db_path),
        "model_id": model_config.get("id"),
        "model_name": model_config.get("model_name"),
        "allow_fast_path": allow_fast,
        "discovered_official_count": len(real_official),
        "discovered_official_roster": [{"id": r["id"], "name": r["name"]} for r in real_official],
        "excluded_official_rows": excluded,
        "tested_characters": [
            {"id": p["character_id"], "name": p["name"], "archetype": p["archetype"], "species": p["species"], "is_sharp": p["is_sharp"], "prompt_len": p["prompt_len"]}
            for p in profiles
        ],
        "probes": [
            {"probe_id": p.probe_id, "title": p.title, "dimension": p.dimension, "user_message": p.user_message}
            for p in PROBES
        ],
        "summary": summary,
        "countertest_summary": countertest_summary,
        "countertest_records": countertest_records,
        "records": records,
    }

    json_path = out_dir / "results.json"
    md_path = out_dir / "report.md"
    json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    md_path.write_text(render_report_md(payload), encoding="utf-8")
    print(f"\nSaved JSON: {json_path}", flush=True)
    print(f"Saved MD:   {md_path}", flush=True)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Read-only batch persona audit for certified PonyChat characters.")
    parser.add_argument("--db", default=str(DEFAULT_DB_PATH))
    parser.add_argument("--out-dir", default=str(DEFAULT_OUT_DIR))
    parser.add_argument("--characters", default="", help="Optional comma-separated character IDs.")
    parser.add_argument("--model-id", default=None)
    parser.add_argument("--concurrency", type=int, default=2, help="Max concurrent turns (keep <=2 to avoid 12B fast-path 6s queue timeouts).")
    parser.add_argument("--dual-only", action="store_true", help="Force Dual (DeepSeek + 12B) by setting allow_fast_path=False.")
    parser.add_argument("--skip-countertest", action="store_true", help="Skip generic_assistant_countertest turns.")
    return parser.parse_args()


if __name__ == "__main__":
    asyncio.run(main_async(parse_args()))
