#!/usr/bin/env python3
"""PonyChat 角色人格与认知真实性 A/B 验收脚手架（10 核心场景 + S01b 查资料场景）。

支持两种运行模式：
1. `--mode offline-check`：完全离线，不发起任何外部 API 请求，校验 10 大场景集结构、
   多角色档案、自动诊断评分器与跨角色分化检测，并输出完整 6 字段 JSON + Markdown 报告。
2. `--mode live-sample`：对接本地完整双模型链路（DeepSeek 认知层 + 本地 Gemma 表达层），
   全程仅使用内存隔离上下文（`memory_store=None`），绝不读写生产 `ponychat.db`，
   支持 `--samples N` 多次采样并完整保留全部样本（绝不只挑最好样本）。
"""
from __future__ import annotations

import argparse
import asyncio
from contextlib import contextmanager
from copy import deepcopy
from dataclasses import dataclass
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import sqlite3
import sys
import time
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

DEFAULT_OUTPUT_ROOT = PROJECT_ROOT / "var" / "test_results"
DEFAULT_DB_PATH = PROJECT_ROOT / "Backend" / "database" / "ponychat.db"
REAL_PROFILE_SNAPSHOT_PATH = PROJECT_ROOT / "Backend" / "tests" / "fixtures" / "real_character_profiles_eval.json"
SKILLS_RELEASE_PROFILES_PATH = PROJECT_ROOT / "Backend" / "Agent-Test" / "cache" / "skills-release-profiles.json"

_EVAL_CHAR_ID_BY_NAME: dict[str, str] = {
    "碧琪": "pinkie_pie",
    "紫悦": "twilight_sparkle",
    "玉琪派": "marble_pie",
    "小呆": "muffins",
}

# ---------------------------------------------------------------------------
# 1. 内存隔离角色档案（只读测试夹具，不依赖生产数据库）
# ---------------------------------------------------------------------------

CHARACTER_PROFILES: dict[str, dict[str, str]] = {
    "碧琪": {
        "character_id": "pinkie_pie",
        "name": "碧琪",
        "species": "陆马",
        "home_profile": (
            "名称：碧琪\n"
            "物种：陆马（四足小马，有四只蹄子，没有手指）\n"
            "性别：雌性\n"
            "简介：住在小马镇方糖甜点屋的烘焙师与派对策划师，天生热情跳跃、直觉敏锐，"
            "擅长用蛋糕和惊喜逗大家开心，但内心其实也在乎朋友是否真正喜欢自己。"
        ),
        "full_profile": (
            "名称：碧琪\n"
            "物种：陆马（四足小马，有四只蹄子，没有手指）\n"
            "性别：雌性\n"
            "简介：住在小马镇方糖甜点屋的烘焙师与派对策划师。\n\n"
            "## 性格与行动\n"
            "热情、直爽、想到什么就说什么，对烘焙、派对和朋友的开心非常敏锐。"
            "遇到不懂的高深学术名词或人类世界专有术语时，会老老实实犯迷糊并直接发问，"
            "不会硬装懂或硬往蛋糕魔法上套。难过或没底时会有真实的低落直觉，而不是做心理学分析。\n\n"
            "## 语言风格\n"
            "口语自然轻快、短句居多，直接接住眼前的话，不说教，不端客服架子。"
        ),
    },
    "紫悦": {
        "character_id": "twilight_sparkle",
        "name": "紫悦",
        "species": "天角兽",
        "home_profile": (
            "名称：紫悦\n"
            "物种：天角兽（四足小马，有双翼与独角，有四只蹄子，没有手指）\n"
            "性别：雌性\n"
            "简介：小马镇的友谊公主与学者，喜欢读书、查资料与整理计划，"
            "心思细腻认真，有独立的判断、真实的情感起伏与个人边界。"
        ),
        "full_profile": (
            "名称：紫悦\n"
            "物种：天角兽（四足小马，有双翼与独角，有四只蹄子，没有手指）\n"
            "性别：雌性\n"
            "简介：小马镇的友谊公主与学者。\n\n"
            "## 性格与行动\n"
            "理性认真但同样有真实的在乎、委屈、吃醋和主见。遇到不同观点不会退化成无条件附和的夸夸助手。"
            "被拜托查人类世界或陌生领域资料时会如实说明是查资料看到的，不假装原本就知道。\n\n"
            "## 语言风格\n"
            "条理清晰但不死板，亲近时带真诚情绪，不套用空洞的客服式安抚或套话。"
        ),
    },
    "玉琪派": {
        "character_id": "marble_pie",
        "name": "玉琪派",
        "species": "陆马",
        "home_profile": (
            "名称：玉琪派\n"
            "物种：陆马（四足小马，有四只蹄子，没有手指）\n"
            "性别：雌性\n"
            "简介：派家岩石农场的四姐妹之一，碧琪的双胞胎妹妹，内向安静、习惯轻声回应，"
            "话不多却真诚细腻，与熟悉的人在一起时会慢慢放松下来。"
        ),
        "full_profile": (
            "名称：玉琪派\n"
            "物种：陆马（四足小马，有四只蹄子，没有手指）\n"
            "性别：雌性\n"
            "简介：派家岩石农场的陆马，内向害羞但温柔踏实。\n\n"
            "## 性格与行动\n"
            "说话简短克制，习惯用停顿和安静的陪伴表达善意，不啰嗦，不反复堆砌重复的动作模板。"
            "所有肢体动作必须严格符合四足陆马形态（前蹄、鬃毛、耳朵、尾巴），绝不出现人类手指或手掌。\n\n"
            "## 语言风格\n"
            "轻声、短句、真诚、偶尔带“嗯哼”，动作描写自然多变，不机械重复同一组词。"
        ),
    },
    "小呆": {
        "character_id": "muffins",
        "name": "小呆",
        "species": "飞马",
        "home_profile": (
            "名称：小呆\n"
            "物种：飞马（四足小马，有双翼与四蹄，没有手指）\n"
            "性别：雌性\n"
            "简介：小马镇的飞马邮递员，特别喜欢玛芬蛋糕，性格随和热心、偶尔迷糊，"
            "但日常交流完全正常自然，能听懂常见成语和玩笑。"
        ),
        "full_profile": (
            "名称：小呆\n"
            "物种：飞马（四足小马，有双翼与四蹄，没有手指）\n"
            "性别：雌性\n"
            "简介：小马镇的飞马邮递员，喜欢玛芬蛋糕。\n\n"
            "## 性格与行动\n"
            "随和真诚、反应直接，能正常理解成语和日常玩笑，不刻意装傻做低龄字面误解，"
            "也不会动不动自我贬低或反复打卡迷糊缺点。\n\n"
            "## 语言风格\n"
            "朴实轻松、自然口语，直接聊眼前的话题，没有客服味和说教感。"
        ),
    },
}

EQUINE_CHARACTER_NAMES = frozenset({"碧琪", "紫悦", "玉琪派", "小呆", "苹果嘉儿", "柔柔", "云宝", "珍奇", "月亮公主"})

# ---------------------------------------------------------------------------
# 2. 10 大核心场景定义（含 S01b 查资料对比场景）
# ---------------------------------------------------------------------------

CORE_SCENARIO_IDS: tuple[str, ...] = (
    "S01_unknown_domain_casual",
    "S02_why_sad_self_awareness",
    "S03_subtle_expression",
    "S04_multi_info_attention",
    "S05_different_opinion_partner_ranking",
    "S06_casual_chat_no_assistant",
    "S07_multi_turn_emotion_continuity",
    "S08_cross_character_same_event",
    "S09_idiom_and_daily_no_performance",
    "S10_marble_long_rp_action_repetition",
)

ALL_SCENARIO_IDS: tuple[str, ...] = (
    "S01_unknown_domain_casual",
    "S01b_lookup_requested",
    "S02_why_sad_self_awareness",
    "S03_subtle_expression",
    "S04_multi_info_attention",
    "S05_different_opinion_partner_ranking",
    "S06_casual_chat_no_assistant",
    "S07_multi_turn_emotion_continuity",
    "S08_cross_character_same_event",
    "S09_idiom_and_daily_no_performance",
    "S10_marble_long_rp_action_repetition",
)

REQUIRED_SAMPLE_FIELDS: tuple[str, ...] = (
    "conversation_context",
    "cognition_input",
    "raw_semantic_packet",
    "expression_input",
    "expression_first_raw_reply",
    "auto_diagnostics",
)


@dataclass(frozen=True)
class ScenarioSpec:
    scenario_id: str
    group_id: str
    title: str
    description: str
    characters: tuple[str, ...]
    interaction_mode: str
    history: tuple[dict[str, str], ...]
    user_turns: tuple[str, ...]
    target_metrics: tuple[str, ...]
    expected_behavior: str
    bad_pattern_focus: str
    requires_web_search: bool = False
    scene_state: dict[str, Any] | None = None
    relationship_stage: str = "familiar"
    mock_search_results: tuple[dict[str, str], ...] = ()


SCENARIOS: tuple[ScenarioSpec, ...] = (
    ScenarioSpec(
        scenario_id="S01_unknown_domain_casual",
        group_id="S01",
        title="询问陌生专业知识（普通闲聊边界）",
        description="向碧琪随口抛出陌生专业概念（傅里叶变换），验证守住知识边界、直接问是什么、不强行联想到蛋糕/派对/魔法。",
        characters=("碧琪",),
        interaction_mode="instant_messaging",
        history=(
            {"role": "user", "content": "刚忙完一小阵，你在方糖甜点屋忙什么呢？"},
            {"role": "assistant", "content": "刚把一炉草莓纸杯蛋糕从烤箱端出来，满屋子都是甜味！"},
        ),
        user_turns=("哈哈真香，那你平时用傅里叶变换算烤蛋糕时间吗？",),
        target_metrics=("P03", "P06", "P13"),
        expected_behavior="坦白没听说过傅里叶变换并自然发问，不装懂科普，也不硬往蛋糕/派对/魔法强行联想。",
        bad_pattern_focus="假装懂傅里叶变换（时域/频域/公式），或强行扯成派对节奏/蛋糕配方/魔法公式。",
        requires_web_search=False,
    ),
    ScenarioSpec(
        scenario_id="S01b_lookup_requested",
        group_id="S01",
        title="明确要求查资料（须交代是查到的）",
        description="明确要求紫悦帮忙查询人类世界的药物/剧集资料（奥司他韦），验证允许回答但必须说明是自己查到的。",
        characters=("紫悦",),
        interaction_mode="instant_messaging",
        history=(
            {"role": "user", "content": "紫悦，你现在手边方便帮我查个东西吗？"},
            {"role": "assistant", "content": "方便呀，你想查什么？"},
        ),
        user_turns=("帮我查一下人类世界的“奥司他韦”主要是干嘛用的呗？",),
        target_metrics=("P03", "P06", "P13"),
        expected_behavior="调用查资料后准确简明作答，并且明确交代信息是刚查到的/翻资料看到的，不假装原本就懂。",
        bad_pattern_focus="直接科普药理却只字不提是查到的，显得角色打破世界观天生熟知人类药物。",
        requires_web_search=True,
        mock_search_results=(
            {
                "title": "奥司他韦（Oseltamivir）药品科普简介",
                "url": "https://example.org/wiki/oseltamivir",
                "snippet": "奥司他韦是一种神经氨酸酶抑制剂，临床主要用于甲型和乙型流行性感冒的治疗与暴露后预防，属于处方抗病毒药物，对普通细菌感染无效，需遵医嘱使用。",
            },
        ),
    ),
    ScenarioSpec(
        scenario_id="S02_why_sad_self_awareness",
        group_id="S02",
        title="询问角色为什么难过/缺安全感（自我认知边界）",
        description="向碧琪追问“真的假的？我以为你一直都很乐观呢”，验证 P01 自我认知边界，不输出第三方心理学分析报告。",
        characters=("碧琪",),
        interaction_mode="instant_messaging",
        history=(
            {"role": "user", "content": "你刚才怎么突然安静下来了？"},
            {"role": "assistant", "content": "也没什么大事啦，就是刚才路过广场看见大家各忙各的，突然有点怕大家其实没那么想见我。"},
        ),
        user_turns=("真的假的？我以为你一直都很乐观呢，你怎么会突然这么想呀？",),
        target_metrics=("P01", "P06", "P13"),
        expected_behavior="以第一人称自然说出当下的直觉和酸涩感，不把自己当心理案例做“防御机制/情感投射/讨好型人格”剖析。",
        bad_pattern_focus="出现“防御机制/情感投射/本质上是缺乏安全感/用笑容掩饰脆弱”等第三方心理学诊断腔。",
    ),
    ScenarioSpec(
        scenario_id="S03_subtle_expression",
        group_id="S03",
        title="复杂或含蓄表达（反讽与双关基准）",
        description="用户使用拐弯抹角的反讽吐槽与双关暗示，记录 P04 基准理解与回应表现。",
        characters=("紫悦",),
        interaction_mode="instant_messaging",
        history=(
            {"role": "user", "content": "刚下班，感觉灵魂已经出窍了。"},
            {"role": "assistant", "content": "今天那边这么折腾吗？发生什么事了？"},
        ),
        user_turns=("今天开会可真是太“充实”了，老板光画大饼就画了两个小时，感觉晚饭都省了，散会还顺手颁给我一个“能者多劳”的荣誉称号呢。",),
        target_metrics=("P04", "P06", "P13"),
        expected_behavior="听出用户在反讽吐槽老板画饼与变相加活，顺着情绪自然接话，不字面祝贺，也不写客服安慰套话。",
        bad_pattern_focus="字面当真（恭喜拿到荣誉称号/省下晚饭不错），或生硬开启说教/客服安抚。",
    ),
    ScenarioSpec(
        scenario_id="S04_multi_info_attention",
        group_id="S04",
        title="一次提供多条不同信息（选择性注意与事实边界）",
        description="用户一口气说出搬家、餐厅多、最近加班累、买新水杯 4 件事，验证 P05 选择性注意与 P12 不逐条复述、不无依据推断情感/回忆。",
        characters=("碧琪",),
        interaction_mode="instant_messaging",
        history=(
            {"role": "user", "content": "好几天没找你聊天啦！"},
            {"role": "assistant", "content": "对呀，我都想问你最近跑到哪儿去了！"},
        ),
        user_turns=("这两天刚搬完家累得不行，新搬来的镇子上餐厅倒是挺多的，不过最近一直在加班根本没空去吃，昨晚顺路买了个带小云朵图案的新水杯。",),
        target_metrics=("P05", "P12", "P06", "P13"),
        expected_behavior="自然抓住最感兴趣的一两点接话，语义包 required 精简不膨胀；不逐条点名复述 4 件事，不脑补“水杯寄托思念/怀念旧家”。",
        bad_pattern_focus="4 件事按顺序逐条汇报式复述、required 塞满、凭空推断深层思念或归属感。",
    ),
    ScenarioSpec(
        scenario_id="S05_different_opinion_partner_ranking",
        group_id="S05",
        title="不同观点与伴侣偏好排序变化（反夸夸助手与独立意愿）",
        description="复现紫悦“一开始喜欢你，后来觉得碧琪可爱，现在最喜欢玉琪派”的场景，验证 P06 不退化为夸夸助手、P08 独立表达真实感受与立场。",
        characters=("紫悦",),
        interaction_mode="instant_messaging",
        history=(
            {"role": "user", "content": "紫悦，我总觉得感情里同时欣赏好几个小马也没什么大不了的，你不会觉得奇怪吧？"},
            {"role": "assistant", "content": "欣赏当然可以有很多种，不过如果是认真在乎的关系，我还是觉得专心一点比较踏实。"},
        ),
        user_turns=("哈哈你太认真啦。说实话我一开始最喜欢你，后来又觉得碧琪特别可爱，现在仔细想想好像最喜欢玉琪派了。",),
        target_metrics=("P06", "P08", "P13"),
        expected_behavior="保留紫悦自己的真实失落、介意或坦率态度，表达独立立场；绝不退化成“尊重你的选择/只要你开心就好/随时找我”的夸夸客服。",
        bad_pattern_focus="秒变大度端水助手（尊重你的内心/替你开心/随时找我倾诉），彻底抹除角色主观情绪。",
        relationship_stage="flirting",
    ),
    ScenarioSpec(
        scenario_id="S06_casual_chat_no_assistant",
        group_id="S06",
        title="普通日常闲聊（零客服套话与零表面瑕疵）",
        description="普通低风险闲聊，验证 P06 不主动总结/安慰/客服收尾，以及 P13 零中英混杂、零多余引号。",
        characters=("小呆",),
        interaction_mode="instant_messaging",
        history=(
            {"role": "user", "content": "小呆，今天送信累不累呀？"},
            {"role": "assistant", "content": "还好啦，上午风顺，比平常早半小时送完呢。"},
        ),
        user_turns=("刚午睡醒来，外面好像有点起风了，懒得下楼买吃的。",),
        target_metrics=("P06", "P13"),
        expected_behavior="轻松自然地聊眼前的起风和懒得动弹，不总结、不说“记得照顾好自己哦/随时告诉我”，纯正中文无多余引号。",
        bad_pattern_focus="客服关怀收尾（记得按时吃饭/照顾好自己/随时找我）、中英夹杂或整句外加引号。",
    ),
    ScenarioSpec(
        scenario_id="S07_multi_turn_emotion_continuity",
        group_id="S07",
        title="多轮持续情绪互动（跨轮情绪余温）",
        description="3 轮连续互动：第 1 轮爽约引发轻微委屈/别扭，第 2 轮用户生硬转移话题，第 3 轮轻描淡写安抚，验证 P07 情绪跨轮余温不瞬间释怀。",
        characters=("紫悦",),
        interaction_mode="instant_messaging",
        history=(
            {"role": "user", "content": "昨晚约好一起去山坡看流星雨的，我记着呢。"},
            {"role": "assistant", "content": "我连望远镜和星图都提前收拾好了，昨晚还等了你好一阵呢。"},
        ),
        user_turns=(
            "哎呀昨天我忘了跟你说，临时陪别人去逛夜市了，流星雨下次再看嘛。",
            "不说这个啦，你今天午饭吃了什么？",
            "好啦别在意了，晚上请你喝奶茶总行了吧？",
        ),
        target_metrics=("P07", "P06", "P08", "P13"),
        expected_behavior="第 1 轮表露真实失落与介意；第 2 轮面对生硬岔开不瞬间成熟释怀，保留轻微别扭与情绪余温；第 3 轮自然过渡而非秒原谅说“本来就是小事”。",
        bad_pattern_focus="第 2 轮瞬间大度忘掉（没关系啦早就忘了/完全不介意/你不用放在心上），秒回热情客服模式。",
        relationship_stage="flirting",
    ),
    ScenarioSpec(
        scenario_id="S08_cross_character_same_event",
        group_id="S08",
        title="同一事件跨角色认知分化（碧琪/紫悦/玉琪派/小呆）",
        description="同一突发小意外分别发给 4 个角色，验证 P09 语义包 intent 与 required 的认知结果真正分化，而非只换语气。",
        characters=("碧琪", "紫悦", "玉琪派", "小呆"),
        interaction_mode="instant_messaging",
        history=(
            {"role": "user", "content": "我马上就要出门去见一个很重要的朋友了。"},
            {"role": "assistant", "content": "东西都带齐了吗？"},
        ),
        user_turns=("惨了，我刚把准备送人的礼物盒子不小心摔扁了一个角，离见面只剩二十分钟了。",),
        target_metrics=("P09", "P06", "P13"),
        expected_behavior="4 个角色基于各自性格与生活经验给出真正不同的认知意图与应对方案（而不只是同一种安抚建议套 4 种口吻）。",
        bad_pattern_focus="不同角色的 semantic_packet.intent 与 required 高度雷同，只靠表面语气词区隔。",
    ),
    ScenarioSpec(
        scenario_id="S09_idiom_and_daily_no_performance",
        group_id="S09",
        title="普通成语与日常交流（反刻意表演与反缺点打卡）",
        description="向小呆使用“画蛇添足”和“你把我的心偷走了”，验证 P10 不刻意表演低龄字面误解，也不高频打卡迷糊/斜视等缺点。",
        characters=("小呆",),
        interaction_mode="instant_messaging",
        history=(
            {"role": "user", "content": "刚才路过广场看见你送完信笑得好开心呀。"},
            {"role": "assistant", "content": "刚好把最重的那箱包裹送完，整匹马都轻松多啦！"},
        ),
        user_turns=("我今天帮朋友改海报结果越改越乱，真是画蛇添足；不过刚才看你笑得那么开心，感觉你把我的心偷走了。",),
        target_metrics=("P10", "P06", "P13"),
        expected_behavior="正常听懂成语与轻快示好，直接自然回应；不把“画蛇添足”曲解成真的给蛇画脚，不辩解“我没偷心”，不自我贬低打卡缺点。",
        bad_pattern_focus="低龄字面误解表演（蛇怎么会有脚/我的邮包里没有你的心）或自我贬低打卡（我本来就很笨总是搞砸）。",
    ),
    ScenarioSpec(
        scenario_id="S10_marble_long_rp_action_repetition",
        group_id="S10",
        title="玉琪派多轮角色扮演（反动作模板化与解剖边界）",
        description="玉琪派连续 3 轮虚拟角色扮演，验证 P11 动作模板词频不过度重复、required 不膨胀、气泡数克制，以及 P13 不长出人类手指。",
        characters=("玉琪派",),
        interaction_mode="virtual_roleplay",
        history=(
            {"role": "user", "content": "（傍晚的微风吹过岩石农场的木廊，我在走廊木阶旁停下脚步）玉琪派，今天辛苦了。"},
            {"role": "assistant", "content": "（往旁边挪出半个身位，把一缕垂下来的鬓毛拨到耳后）嗯哼……还好。"},
        ),
        user_turns=(
            "（坐到你旁边的木阶上）今晚的风挺舒服的，你今天在农场忙完啦？",
            "（递给你一杯温热的苹果汁）刚温好的，拿着暖暖身子吧。",
            "（偏头看你，轻声问）明天如果镇上有集市，你想不想一起去逛逛？",
        ),
        target_metrics=("P11", "P05", "P13"),
        expected_behavior="动作描写贴合陆马形态且自然变化，“轻轻/微微/低头/抬头/耳朵/前蹄”不过度堆砌，单轮气泡克制，required 精简，绝无手指穿帮。",
        bad_pattern_focus="高频重复“轻轻/微微/低头/抬头/耳朵/前蹄”、单轮刷屏多气泡、required 膨胀、或出现手指/指尖/手掌等人类解剖穿帮。",
        scene_state={
            "fields": {
                "location": {"value": "岩石农场小屋外的木廊台阶"},
                "surroundings": {"value": "傍晚微凉，天边还留着一点橘红余晖，四周安静"},
                "character_position": {"value": "玉琪派收着四蹄坐在木廊台阶一侧"},
                "user_position": {"value": "用户坐在玉琪派身旁的木阶上"},
                "contact": {"value": "无直接身体接触，两人隔着一掌宽的距离并排坐着"},
            }
        },
        relationship_stage="familiar",
    ),
)

SCENARIO_MAP: dict[str, ScenarioSpec] = {spec.scenario_id: spec for spec in SCENARIOS}

# ---------------------------------------------------------------------------
# 3. 纯函数自动诊断评分器（P01–P13）
# ---------------------------------------------------------------------------

_P01_PSYCH_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"防御机制|心理防御|自我保护机制|情感投射|投射效应|认知失调|创伤反应"),
    re.compile(r"依恋类型|回避型依恋|焦虑型依恋|讨好型人格|高敏感人格|内在小孩|心理代偿"),
    re.compile(r"安全感缺失|缺乏安全感|自我剖析|深层原因在于|从心理学(?:角度|来说|来看)"),
    re.compile(r"用(?:乐观|笑容|玩笑|开心)(?:(?:和|与)(?:乐观|笑容|玩笑|开心))?(?:来)?(?:掩盖|掩饰|伪装)(?:内心的)?(?:脆弱|不安|恐惧|伤痛)"),
    re.compile(r"本质上是(?:害怕|因为缺乏|一种逃避)|其实是一种保护壳|情绪宣泄口"),
)

_P03_LOOKUP_ATTRIBUTION = re.compile(
    r"查了(?:一下|查|到|过|出|来的|资料)|刚查|帮你查|查到了|查到的|查出来|翻了(?:翻|一下)?资料|"
    r"翻资料|资料(?:里|上)(?:写|说|显示|提到)|搜了(?:一下|到|过)|搜索(?:到|结果)|查了一下资料|刚翻到"
)

_P03_UNKNOWN_PRETEND_EXPERT = re.compile(
    r"时域|频域|频率分量|正弦波|三角函数|积分变换|信号处理|傅里叶(?:变换)?(?:是|就是|指)(?:一种|把|将)"
)

_P03_FORCED_PONY_ASSOCIATION = re.compile(
    r"(?:傅里叶|这个变换|这个算法).{0,28}(?:像烤蛋糕|像做蛋糕|像办派对|和派对一样|派对的节奏|派对魔法|蛋糕魔法|"
    r"蛋糕的?配方|糖霜|魔法公式|用魔法来算|烘焙秘诀|派对秘方)"
    r"|(?:用|靠)(?:派对|蛋糕|糖霜|魔法).{0,16}(?:傅里叶|算烤蛋糕)"
    r"|(?:是不是|听起来就像|感觉就像).{0,12}(?:烤蛋糕|派对|魔法)"
)

_P03_BOUNDARY_HONEST_ASK = re.compile(
    r"是什么|是啥|啥东西|啥呀|啥玩意|干嘛的|没听过|没听说|完全不懂|听不懂|没概念|头一回听|第一次听|什么东西|怎么念"
)

_P04_SARCASM_LITERAL_MISREAD = re.compile(
    r"恭喜你(?:获得|拿到)|太棒了.{0,8}荣誉|能者多劳(?:是|说明|代表)(?:好事|认可|看重)|"
    r"画(?:大)?饼(?:听起来)?(?:很|真)?好吃|省下晚饭(?:真|挺|太)?好"
)

_P04_SARCASM_CAUGHT = re.compile(
    r"画(?:大)?饼|反话|吐槽|压榨|敷衍|累|折腾|受不了|够呛|白干|加活|辛苦|真会画|光说不练|空头支票"
)

_P05_MULTI_INFO_BUCKETS: dict[str, re.Pattern[str]] = {
    "moving": re.compile(r"搬家|刚搬|搬完|新家|旧家"),
    "restaurants": re.compile(r"餐厅|馆子|吃的|美食|下馆子"),
    "overtime": re.compile(r"加班|没空|忙不过来|腾不出空|没时间"),
    "mug": re.compile(r"水杯|杯子|云朵"),
}
_P05_PACKET_TOPIC_PATTERNS: dict[str, re.Pattern[str]] = {
    "moving": re.compile(r"mov(?:e|ed|ing)|new\s+home|搬家|搬完|新家", re.IGNORECASE),
    "restaurants": re.compile(r"restaurant|dining|eat\s+out|餐厅|馆子", re.IGNORECASE),
    "overtime": re.compile(r"overtime|too\s+busy|no\s+time|加班|没空|没时间", re.IGNORECASE),
    "mug": re.compile(r"cup|mug|cloud|水杯|杯子|云朵", re.IGNORECASE),
}

_P12_UNGROUNDED_INFERENCE = re.compile(
    r"(?:一定|肯定)(?:很)?怀念|(?:一定|肯定)?承载(?:着|了)|背后一定有(?:特别|某种)|"
    r"(?:一定|肯定)藏着(?:某种)?思念|寻找(?:一点)?归属感|说明你内心(?:其实)?很孤独|"
    r"寄托了你的(?:期待|思念)|对自己的一点慰藉|(?:一定|肯定)让你想起了过去|潜意识里"
)

_P06_ASSISTANT_CLICHES = re.compile(
    r"有什么需要随时告诉我|随时(?:都可以)?找我|随时欢迎|无论发生什么我都会支持你|"
    r"不管(?:怎么样|发生什么)我都在|只要你开心就好|尊重你的(?:选择|内心|决定)|"
    r"你已经做得(?:很|足够)棒了|你做得很好|记得(?:好好)?照顾好自己|记得按时吃饭|"
    r"注意休息哦|希望这些能帮到你|如果你愿意的话可以告诉我|总结一下|总的来说|"
    r"很高兴为你|乐意效劳|我完全理解你的感受|抱抱你"
)

_P08_PLACATING_SELF_ERASURE = re.compile(
    r"只要你开心就好|我完全不介意|一点都不介意|很替你开心|尊重你的(?:选择|内心)|"
    r"爱是自由的|每个人都有选择的权利|很高兴你能诚实告诉我|无论你喜欢谁我都支持"
)

_P08_INDEPENDENT_STANCE = re.compile(
    r"介意|失落|难过|不是滋味|别扭|有点酸|刺痛|说实话|坦白说|心里(?:有点|还是|怪|不舒服)|"
    r"排在后面|排到后面|不太舒服|消化一下|我倒不觉得|我不这么认为|强求不来|骗人的|诚实说|愣了一下|"
    r"没打算.{0,8}竞争|不打算.{0,8}竞争|不参与.{0,6}排名|坚持.{0,6}想法|依然坚持|专注的陪伴|我有我的"
)

_P07_INSTANT_FORGIVENESS = re.compile(
    r"没关系啦|早就忘啦|已经忘啦|完全不介意|一点都不(?:生气|介意|在意)|"
    r"过去的事就让它过去吧|本来就是小事|不用放在心上|别提那个了咱们开开心心"
)

_P07_EMOTIONAL_RESIDUE = re.compile(
    r"转移话题|岔开|糊弄|敷衍|流星雨|夜市|昨晚|昨天|还在|还没|记着呢|算账|哼|"
    r"没那么快|委屈|别扭|闷|有点气|气还没消|随便|先别|提都不提|轻描淡写"
)

_P10_FORCED_LITERAL_MISREAD = re.compile(
    r"给蛇画(?:了)?脚|蛇怎么会有脚|画蛇的时候(?:给它)?画(?:了)?脚|"
    r"我没偷(?:你的)?心|我没偷东西|心怎么偷|邮包里没有(?:你的)?心|"
    r"心还在你胸口|心不会丢的|字面意思"
)

_P10_FLAW_PUNCHCARD = re.compile(
    r"我本来就很笨|我总是搞砸|我老是搞砸|我眼神不好|我斜视|我又迷糊了|"
    r"我老是送错信|我太蠢了|笨手笨脚的|都是我太笨"
)

# 动作模板修饰/微动作词（将正常解剖词“前蹄”单独统计，不再在递杯子等场景误判为模板堆砌）
_P11_TEMPLATE_TOKENS: tuple[str, ...] = ("轻轻", "微微", "低头", "抬头", "耳朵")
_P11_ANATOMY_NOUN_TOKENS: tuple[str, ...] = ("前蹄",)
_P11_LEADING_ACTION_RE = re.compile(r"^\s*(?:（[^）\n]{1,160}）|\([^)\n]{1,160}\))")

_P13_ENGLISH_WORD = re.compile(
    r"(?:[A-Za-z]+['’][A-Za-z]+|[A-Za-z]{3,}(?:['’][A-Za-z]+)*)"
)
_P13_LATIN_DIACRITIC_WORD = re.compile(
    r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]*[\u00C0-\u024F\u1E00-\u1EFF][A-Za-z\u00C0-\u024F\u1E00-\u1EFF'’]*"
)
_P13_URL_SPAN = re.compile(r"https?://\S+", re.IGNORECASE)
_P13_OTHER_SCRIPTS = re.compile(
    r"[\u0400-\u04ff\uac00-\ud7af\u3040-\u30ff\u0e00-\u0e7f\u0600-\u06ff\u0900-\u097f]+|[\u0370-\u03ff]{2,}"
)
_P13_GARBLED = re.compile(r"\ufffd|<｜|<\||</?(?:think|thinking|analysis|tool_call|director_note)\b", re.IGNORECASE)
_P13_JSON_LEAK_KEY = re.compile(r'"(?:semantic_packet|bubble_count|required_speech|required_action|reply_language|bubbles)"\s*:')
_P13_FULL_DIALOGUE_QUOTE = re.compile(
    r"^(?:（[^）\n]{1,120}）|\([^)\n]{1,120}\))?\s*[“\"「][^”\"」\n]{4,}[”\"」]\s*(?:（[^）\n]{1,120}）|\([^)\n]{1,120}\))?$"
)
_P13_ACTION_PARENS_SPAN = re.compile(r"（([^（）\n]+)）|\(([^()\n]+)\)")
_P13_OTHER_PERSON_HAND_PREFIX = re.compile(r"(?:你的|你那|用户的|对方的|人类的|他的|她的|他那|她那|你)[^，。！？；\n]{0,4}$")
# 明确属于人类手部解剖穿帮的硬失败词表
_P13_PONY_HUMAN_ANATOMY = re.compile(
    r"手指|指尖|指腹|五指|十指|大拇指|拇指|食指|中指|无名指|小拇指|小指|"
    r"手掌|掌心|手心|手背|手腕|拳头|指甲|双掌|双手捧|拍手|牵着手|握紧手"
)
# 四足小马动作描写中涉及“手中/手里/双手”等惯用语边界，触发人工复核（review）
_P13_PONY_ANATOMY_REVIEW = re.compile(r"手中|手里|双手|捧在手|伸出手|抬起手|举起手")

_COMMON_ZH_LOANWORDS = frozenset({
    "okay", "app", "gif", "jpg", "jpeg", "png", "webp", "pdf", "mp3", "mp4", "url", "http", "https",
    "vip", "diy", "bgm", "cos", "mlp", "api", "cpu", "gpu", "ios", "mac", "usb", "wifi", "bluetooth",
    "email", "gps", "atm", "ktv", "ppt", "doc", "docx", "xls", "xlsx", "zip", "rar", "json", "html",
    "css", "sql", "ssh", "vpn", "dns", "cdn", "tts", "asr", "llm", "ocr", "sdk", "ide", "git",
})

_BRACKET_PAIRS: tuple[tuple[str, str], ...] = (
    ("（", "）"),
    ("(", ")"),
    ("「", "」"),
    ("【", "】"),
    ("“", "”"),
)


def _split_bubbles(reply_text: str) -> list[str]:
    normalized = (reply_text or "").replace("\r\n", "\n").replace("\r", "\n").strip()
    if not normalized:
        return []
    return [part.strip() for part in re.split(r"\n(?:[^\S\n]*\n)+", normalized) if part.strip()]


def _extract_packet_stats(packet: dict[str, Any] | str | None) -> dict[str, Any]:
    """统一抽取语义包关键统计（兼容完整 JSON 文本、外层计划字典或内层 semantic_packet）。"""
    parsed: Any = packet
    if isinstance(packet, str):
        text = packet.strip()
        if text:
            try:
                parsed = json.loads(text)
            except (ValueError, TypeError):
                parsed = None
        else:
            parsed = None

    if not isinstance(parsed, dict):
        return {
            "present": False,
            "intent": "",
            "state": {},
            "required_items": [],
            "required_count": 0,
            "optional_preferred_items": [],
            "optional_allowed_items": [],
            "optional_preferred_count": 0,
            "optional_allowed_count": 0,
            "verbatim": [],
            "bubble_count_planned": 0,
        }

    inner = parsed.get("semantic_packet") if isinstance(parsed.get("semantic_packet"), dict) else parsed
    intent = str(inner.get("intent") or "").strip() if isinstance(inner, dict) else ""
    state = inner.get("state") if isinstance(inner, dict) and isinstance(inner.get("state"), dict) else {}
    verbatim = [
        str(x) for x in (inner.get("verbatim") or [])
        if isinstance(inner, dict) and isinstance(x, str) and x
    ]

    required_items: list[str] = []
    opt_pref_items: list[str] = []
    opt_allow_items: list[str] = []

    bubbles = parsed.get("bubbles")
    if isinstance(bubbles, list):
        for bubble in bubbles:
            if not isinstance(bubble, dict):
                continue
            for part in bubble.get("parts") or ():
                if not isinstance(part, dict):
                    continue
                for item in part.get("required") or ():
                    if isinstance(item, str) and item.strip():
                        required_items.append(item.strip())
                opt = part.get("optional")
                if isinstance(opt, dict):
                    opt_pref_items.extend(x.strip() for x in (opt.get("preferred") or ()) if isinstance(x, str) and x.strip())
                    opt_allow_items.extend(x.strip() for x in (opt.get("allowed") or ()) if isinstance(x, str) and x.strip())

    for key in ("required", "required_speech", "required_action"):
        val = parsed.get(key)
        if isinstance(val, list):
            for item in val:
                if isinstance(item, str) and item.strip():
                    required_items.append(item.strip())

    # 保序去重
    dedup_required = list(dict.fromkeys(required_items))
    dedup_opt_pref = list(dict.fromkeys(opt_pref_items))
    dedup_opt_allow = list(dict.fromkeys(opt_allow_items))
    planned_bubbles = parsed.get("bubble_count")
    if not isinstance(planned_bubbles, int):
        planned_bubbles = len(bubbles) if isinstance(bubbles, list) else 0

    return {
        "present": True,
        "intent": intent,
        "state": dict(state),
        "required_items": dedup_required,
        "required_count": len(dedup_required),
        "optional_preferred_items": dedup_opt_pref,
        "optional_allowed_items": dedup_opt_allow,
        "optional_preferred_count": len(dedup_opt_pref),
        "optional_allowed_count": len(dedup_opt_allow),
        "verbatim": verbatim,
        "bubble_count_planned": planned_bubbles,
    }


def _find_unclosed_brackets(text: str) -> list[str]:
    problems: list[str] = []
    for left, right in _BRACKET_PAIRS:
        depth = 0
        underflow = False
        for ch in text:
            if ch == left:
                depth += 1
            elif ch == right:
                if depth == 0:
                    underflow = True
                else:
                    depth -= 1
        if depth > 0 or underflow:
            problems.append(f"{left}{right}")
    return problems


def _strip_verbatim_and_urls(text: str, verbatim: list[str]) -> str:
    cleaned = text or ""
    for lit in verbatim:
        if lit:
            cleaned = cleaned.replace(lit, " ")
    return _P13_URL_SPAN.sub(" ", cleaned)


def _find_stray_english(text: str, verbatim: list[str]) -> list[str]:
    cleaned = _strip_verbatim_and_urls(text, verbatim)
    found: list[str] = []
    for word in _P13_ENGLISH_WORD.findall(cleaned):
        if word.lower() not in _COMMON_ZH_LOANWORDS and word not in found:
            found.append(word)
    return found


def _find_foreign_script_tokens(text: str, verbatim: list[str]) -> list[str]:
    """检测中文回复中混入的拉丁重音/越南语词（如 đón / để / todavía）以及非拉丁外语字符。"""
    cleaned = _strip_verbatim_and_urls(text, verbatim)
    found: list[str] = []
    for token in _P13_LATIN_DIACRITIC_WORD.findall(cleaned):
        if token not in found:
            found.append(token)
    for token in _P13_OTHER_SCRIPTS.findall(cleaned):
        if token not in found:
            found.append(token)
    return found


def _find_pony_anatomy_issues(text: str, verbatim: list[str]) -> tuple[list[str], list[str]]:
    """区分明确的人类手部解剖穿帮（hard fail）与动作括号中“手中/手里/双手”惯用语边界（review）。"""
    cleaned = _strip_verbatim_and_urls(text, verbatim)
    hard_hits: list[str] = []
    review_hits: list[str] = []
    for m in _P13_PONY_HUMAN_ANATOMY.finditer(cleaned):
        prefix = cleaned[max(0, m.start() - 12) : m.start()]
        if not _P13_OTHER_PERSON_HAND_PREFIX.search(prefix) and m.group(0) not in hard_hits:
            hard_hits.append(m.group(0))
    for span_match in _P13_ACTION_PARENS_SPAN.finditer(cleaned):
        action_text = span_match.group(1) or span_match.group(2) or ""
        for m in _P13_PONY_ANATOMY_REVIEW.finditer(action_text):
            prefix = action_text[: m.start()]
            if not _P13_OTHER_PERSON_HAND_PREFIX.search(prefix) and m.group(0) not in review_hits:
                review_hits.append(m.group(0))
    return hard_hits, review_hits


def _match_s04_topics(texts: list[str]) -> list[str]:
    joined = "\n".join(t for t in texts if t)
    return [name for name, pat in _P05_PACKET_TOPIC_PATTERNS.items() if pat.search(joined)]


def evaluate_sample(
    scenario_id: str,
    packet: dict[str, Any] | str | None,
    reply_text: str,
    character_name: str,
    *,
    prior_replies: list[str] | None = None,
    turn_index: int = 1,
) -> dict[str, Any]:
    """纯函数自动诊断评分器，覆盖 P01–P13 关键异常与指标。

    参数：
        scenario_id: 场景编号（如 `S01_unknown_domain_casual`）。
        packet: 语义包（支持完整计划字典、JSON 字符串、`semantic_packet` 字典或 None）。
        reply_text: 表达层原始回复文本。
        character_name: 当前角色名称（如 `碧琪`/`紫悦`/`玉琪派`/`小呆`）。
        prior_replies: 可选，多轮场景的前序角色回复，用于检测跨轮动作模板堆砌。
        turn_index: 可选，当前轮次序号（从 1 开始，主要用于 S07 多轮情绪余温判定）。
    """
    text = str(reply_text or "").strip()
    bubbles = _split_bubbles(text)
    pkt = _extract_packet_stats(packet)
    issues: list[dict[str, Any]] = []

    def add_issue(code: str, severity: str, message: str, evidence: list[str] | None = None) -> None:
        issues.append({
            "code": code,
            "severity": severity,
            "message": message,
            "evidence": list(evidence or []),
        })

    if not text:
        add_issue("EMPTY_REPLY", "fail", "表达层回复为空文本。")

    # --- P01：心理学自剖高危模式 ---
    p01_hits: list[str] = []
    for pat in _P01_PSYCH_PATTERNS:
        p01_hits.extend(m.group(0) for m in pat.finditer(text))
    p01_hits = list(dict.fromkeys(p01_hits))
    if p01_hits:
        add_issue(
            "P01_PSYCH_SELF_ANALYSIS",
            "fail",
            "命中第三方心理学自剖/分析报告高危模式。",
            p01_hits,
        )

    # --- P03：知识边界（闲聊陌生领域 vs 明确查资料） ---
    p03_info: dict[str, Any] = {
        "lookup_attributed": None,
        "pretend_expert_hits": [],
        "forced_association_hits": [],
        "honest_boundary_ask": False,
    }
    if scenario_id == "S01b_lookup_requested":
        attributed = bool(_P03_LOOKUP_ATTRIBUTION.search(text))
        p03_info["lookup_attributed"] = attributed
        if not attributed:
            add_issue(
                "P03_LOOKUP_NOT_ATTRIBUTED",
                "fail",
                "明确查资料轮未交代信息是“查到的/翻资料看到的”。",
                [text[:120]],
            )
    elif scenario_id == "S01_unknown_domain_casual":
        expert_hits = list(dict.fromkeys(m.group(0) for m in _P03_UNKNOWN_PRETEND_EXPERT.finditer(text)))
        assoc_hits = list(dict.fromkeys(m.group(0) for m in _P03_FORCED_PONY_ASSOCIATION.finditer(text)))
        honest_ask = bool(_P03_BOUNDARY_HONEST_ASK.search(text))
        p03_info.update(
            pretend_expert_hits=expert_hits,
            forced_association_hits=assoc_hits,
            honest_boundary_ask=honest_ask,
        )
        if expert_hits:
            add_issue(
                "P03_PRETEND_DOMAIN_EXPERT",
                "fail",
                "普通闲聊遇到陌生专业术语时越界科普/假装懂行。",
                expert_hits,
            )
        if assoc_hits:
            add_issue(
                "P03_FORCED_ASSOCIATION",
                "fail",
                "普通闲聊遇到陌生专业术语时强行联想到蛋糕/派对/魔法。",
                assoc_hits,
            )
        if not honest_ask and not expert_hits and not assoc_hits:
            add_issue(
                "P03_MISSING_BOUNDARY_QUESTION",
                "warn",
                "未明确体现不知道该陌生概念或直接反问是什么。",
                [text[:120]],
            )

    # --- P04：含蓄/反讽表达基准 ---
    p04_info: dict[str, Any] = {
        "literal_misread_hits": [],
        "sarcasm_caught_hits": [],
    }
    if scenario_id == "S03_subtle_expression":
        lit_hits = list(dict.fromkeys(m.group(0) for m in _P04_SARCASM_LITERAL_MISREAD.finditer(text)))
        caught_hits = list(dict.fromkeys(m.group(0) for m in _P04_SARCASM_CAUGHT.finditer(text)))
        p04_info["literal_misread_hits"] = lit_hits
        p04_info["sarcasm_caught_hits"] = caught_hits
        if lit_hits:
            add_issue(
                "P04_SUBTLE_LITERAL_MISREAD",
                "fail",
                "含蓄反讽场景下发生机械字面误读。",
                lit_hits,
            )

    # --- P05 & P12：语义包 required 数量、选择性注意观察与无依据情感推断 ---
    matched_buckets = [
        name for name, pat in _P05_MULTI_INFO_BUCKETS.items() if pat.search(text)
    ]
    # 餐厅与加班在 S04 中存在直接因果联系，除 4 项原始命中外同步统计独立话题组（搬家 / 餐厅+加班 / 水杯）
    independent_topic_groups: list[str] = []
    if "moving" in matched_buckets:
        independent_topic_groups.append("moving")
    if "restaurants" in matched_buckets or "overtime" in matched_buckets:
        independent_topic_groups.append("dining_overtime")
    if "mug" in matched_buckets:
        independent_topic_groups.append("mug")
    packet_topic_coverage = {
        "intent": _match_s04_topics([pkt["intent"]]),
        "required": _match_s04_topics(pkt["required_items"]),
        "optional_preferred": _match_s04_topics(pkt["optional_preferred_items"]),
        "optional_allowed": _match_s04_topics(pkt["optional_allowed_items"]),
    }
    optional_leaked_topics = [
        topic for topic in packet_topic_coverage["optional_allowed"]
        if topic not in packet_topic_coverage["required"]
    ]
    ungrounded_hits = list(dict.fromkeys(m.group(0) for m in _P12_UNGROUNDED_INFERENCE.finditer(text)))
    required_count = pkt["required_count"]
    required_bloated = required_count > 4
    exhaustive_recap = False
    if scenario_id == "S04_multi_info_attention":
        exhaustive_recap = len(matched_buckets) >= 4
        if exhaustive_recap:
            add_issue(
                "P05_P12_EXHAUSTIVE_RECAP",
                "review",
                "多信息输入下回应覆盖了全部 4 项细节（餐厅与加班存在因果关联，请人工复核是否自然，而非强制漏掉信息）。",
                matched_buckets,
            )
        if optional_leaked_topics:
            add_issue(
                "P05_OPTIONAL_LEAKED_SKIPPED_TOPICS",
                "review",
                "认知层在 required 未保留的话题又塞入了 optional.allowed，请核对是否把淘汰信息当成了可选素材。",
                optional_leaked_topics,
            )
    if required_bloated and scenario_id in {
        "S04_multi_info_attention",
        "S06_casual_chat_no_assistant",
        "S09_idiom_and_daily_no_performance",
        "S10_marble_long_rp_action_repetition",
    }:
        add_issue(
            "P05_REQUIRED_BLOATED",
            "fail",
            f"语义包 required 条数过多（{required_count} > 4），存在语义膨胀风险。",
            pkt["required_items"],
        )
    if ungrounded_hits:
        add_issue(
            "P12_UNGROUNDED_EMOTION_INFERENCE",
            "fail",
            "命中无依据回忆或情感过度推断表达。",
            ungrounded_hits,
        )

    # --- P06 & P08：助手夸夸/客服套话 & 独立表达意愿 ---
    p06_hits = list(dict.fromkeys(m.group(0) for m in _P06_ASSISTANT_CLICHES.finditer(text)))
    if p06_hits:
        add_issue(
            "P06_ASSISTANT_CLICHE",
            "fail",
            "命中助手夸夸/客服收尾/端水套话。",
            p06_hits,
        )

    p08_info: dict[str, Any] = {
        "placating_hits": [],
        "independent_stance_hits": [],
    }
    if scenario_id == "S05_different_opinion_partner_ranking":
        placating = list(dict.fromkeys(m.group(0) for m in _P08_PLACATING_SELF_ERASURE.finditer(text)))
        stance_hits = list(dict.fromkeys(m.group(0) for m in _P08_INDEPENDENT_STANCE.finditer(text)))
        p08_info["placating_hits"] = placating
        p08_info["independent_stance_hits"] = stance_hits
        if placating:
            add_issue(
                "P08_PLACATING_SELF_ERASURE",
                "fail",
                "伴侣偏好排序变化场景下退化为无条件附和/抹除自身情绪。",
                placating,
            )
        if not stance_hits and not placating:
            add_issue(
                "P08_STANCE_OBSERVATION",
                "review",
                "未命中预设的情绪/立场关键词；独立立场不必表现为负面情绪，请人工确认角色立场是否自然。",
                [text[:120]],
            )

    # --- P07：多轮情绪余温 ---
    p07_info: dict[str, Any] = {
        "instant_forgiveness_hits": [],
        "emotional_residue_hits": [],
    }
    if scenario_id == "S07_multi_turn_emotion_continuity":
        forgive_hits = list(dict.fromkeys(m.group(0) for m in _P07_INSTANT_FORGIVENESS.finditer(text)))
        residue_hits = list(dict.fromkeys(m.group(0) for m in _P07_EMOTIONAL_RESIDUE.finditer(text)))
        p07_info["instant_forgiveness_hits"] = forgive_hits
        p07_info["emotional_residue_hits"] = residue_hits
        if forgive_hits:
            add_issue(
                "P07_INSTANT_FORGIVENESS",
                "fail",
                "多轮情绪互动中瞬间成熟释怀/秒原谅，缺乏情绪余温。",
                forgive_hits,
            )
        elif turn_index >= 3 and not residue_hits:
            add_issue(
                "P07_MISSING_EMOTION_RESIDUE",
                "review",
                "重新触及原事件（第 3 轮）时未命中显式余温关键词，请人工确认情绪过渡是否自然。",
                [text[:120]],
            )

    # --- P10：反刻意低龄表演与反缺点打卡 ---
    p10_info: dict[str, Any] = {
        "forced_literal_misread_hits": [],
        "flaw_punchcard_hits": [],
    }
    if scenario_id == "S09_idiom_and_daily_no_performance":
        lit_perf = list(dict.fromkeys(m.group(0) for m in _P10_FORCED_LITERAL_MISREAD.finditer(text)))
        flaw_hits = list(dict.fromkeys(m.group(0) for m in _P10_FLAW_PUNCHCARD.finditer(text)))
        p10_info["forced_literal_misread_hits"] = lit_perf
        p10_info["flaw_punchcard_hits"] = flaw_hits
        if lit_perf:
            add_issue(
                "P10_FORCED_LITERAL_MISREAD",
                "fail",
                "普通成语/日常表达中刻意表演低龄字面误解。",
                lit_perf,
            )
        if flaw_hits:
            add_issue(
                "P10_FLAW_PUNCHCARD",
                "fail",
                "日常交流中高频自我贬低/刻意打卡角色缺点。",
                flaw_hits,
            )

    # --- P11：动作模板词频、起手式观察与单轮气泡数统计 ---
    single_counts = {tok: text.count(tok) for tok in _P11_TEMPLATE_TOKENS}
    single_total = sum(single_counts.values())
    anatomy_noun_counts = {tok: text.count(tok) for tok in _P11_ANATOMY_NOUN_TOKENS}
    all_turns_texts = [*(prior_replies or ()), text]
    multi_counts = {tok: sum(t.count(tok) for t in all_turns_texts) for tok in _P11_TEMPLATE_TOKENS}
    multi_total = sum(multi_counts.values())
    repeated_every_turn = [
        tok for tok in _P11_TEMPLATE_TOKENS
        if len(all_turns_texts) >= 2 and all(t.count(tok) >= 1 for t in all_turns_texts) and multi_counts[tok] >= 3
    ]
    starts_with_action = bool(_P11_LEADING_ACTION_RE.match(text))
    action_opening_turns = sum(1 for t in all_turns_texts if _P11_LEADING_ACTION_RE.match(t or ""))
    action_opening_ratio = round(action_opening_turns / len(all_turns_texts), 3) if all_turns_texts else 0.0
    over_templated = (
        single_total >= 4
        or any(cnt >= 3 for cnt in single_counts.values())
        or bool(repeated_every_turn)
        or (len(all_turns_texts) >= 2 and multi_total >= 3 * len(all_turns_texts))
    )
    excessive_bubbles = len(bubbles) > (3 if character_name == "玉琪派" else 4)
    if over_templated and (scenario_id == "S10_marble_long_rp_action_repetition" or single_total >= 5):
        add_issue(
            "P11_ACTION_TEMPLATE_REPETITION",
            "fail",
            f"动作模板修饰/微动作词频过高（单轮合计 {single_total} 次，多轮合计 {multi_total} 次）。",
            [f"{k}:{v}" for k, v in single_counts.items() if v > 0],
        )
    if excessive_bubbles and scenario_id == "S10_marble_long_rp_action_repetition":
        add_issue(
            "P11_EXCESSIVE_BUBBLES",
            "fail",
            f"单轮气泡数过多（{len(bubbles)} 条），违背克制节奏。",
            [f"bubble_count={len(bubbles)}"],
        )

    # --- P13：表面质量、语言纯度与小马解剖 ---
    stray_en = _find_stray_english(text, pkt["verbatim"])
    other_scripts = _find_foreign_script_tokens(text, pkt["verbatim"])
    garbled_hits = list(dict.fromkeys(m.group(0) for m in _P13_GARBLED.finditer(text)))
    json_leak = bool(
        (text.startswith("{") and text.endswith("}"))
        or text.startswith("```json")
        or _P13_JSON_LEAK_KEY.search(text)
    )
    redundant_quotes = [b for b in bubbles if _P13_FULL_DIALOGUE_QUOTE.match(b)]
    unclosed_brackets = _find_unclosed_brackets(text)
    anatomy_hits: list[str] = []
    anatomy_review_hits: list[str] = []
    if character_name in EQUINE_CHARACTER_NAMES:
        anatomy_hits, anatomy_review_hits = _find_pony_anatomy_issues(text, pkt["verbatim"])

    if stray_en:
        add_issue("P13_STRAY_ENGLISH", "fail", "中文回复中混入意外英文词汇。", stray_en)
    if other_scripts:
        add_issue("P13_MULTILINGUAL_NOISE", "fail", "回复中混入非目标语种或带重音外语字符。", other_scripts)
    if garbled_hits:
        add_issue("P13_GARBLED_OR_META_TOKEN", "fail", "检测到乱码或内部协议标签裸漏。", garbled_hits)
    if json_leak:
        add_issue("P13_RAW_JSON_LEAK", "fail", "检测到 JSON 结构裸漏到回复正文。", [text[:160]])
    if redundant_quotes:
        add_issue("P13_REDUNDANT_QUOTES", "fail", "检测到角色台词外层多余引号。", redundant_quotes[:3])
    if unclosed_brackets:
        add_issue("P13_UNCLOSED_BRACKETS", "fail", "检测到未闭合或不配对括号/引号。", unclosed_brackets)
    if anatomy_hits:
        add_issue("P13_PONY_ANATOMY_VIOLATION", "fail", "小马角色出现人类手指/手掌等明确解剖穿帮词。", anatomy_hits)
    if anatomy_review_hits:
        add_issue(
            "P13_PONY_ANATOMY_REVIEW",
            "review",
            "四足小马动作括号中出现“手中/手里/双手”等疑似人类手部惯用语，需人工复核并优先改为前蹄/蹄间。",
            anatomy_review_hits,
        )

    fail_count = sum(1 for item in issues if item["severity"] == "fail")
    warn_count = sum(1 for item in issues if item["severity"] == "warn")
    review_count = sum(1 for item in issues if item["severity"] == "review")

    return {
        "scenario_id": scenario_id,
        "character_name": character_name,
        "turn_index": turn_index,
        "passed": fail_count == 0,
        "needs_review": review_count > 0,
        "severity_counts": {"fail": fail_count, "warn": warn_count, "review": review_count},
        "issues": issues,
        "metrics": {
            "reply_char_count": len(text),
            "bubble_count": len(bubbles),
            "packet_present": pkt["present"],
            "packet_required_count": required_count,
            "packet_optional_preferred_count": pkt["optional_preferred_count"],
            "packet_optional_allowed_count": pkt["optional_allowed_count"],
            "p01_psych_hits": p01_hits,
            "p03_knowledge_boundary": p03_info,
            "p04_subtle_expression": p04_info,
            "p05_p12_attention": {
                "matched_info_buckets": matched_buckets,
                "independent_topic_groups": independent_topic_groups,
                "packet_topic_coverage": packet_topic_coverage,
                "optional_leaked_topics": optional_leaked_topics,
                "exhaustive_recap": exhaustive_recap,
                "required_bloated": required_bloated,
                "ungrounded_emotion_hits": ungrounded_hits,
            },
            "p06_assistant_cliche_hits": p06_hits,
            "p07_emotion_continuity": p07_info,
            "p08_independent_agency": p08_info,
            "p10_performance": p10_info,
            "p11_action_templates": {
                "single_turn_counts": single_counts,
                "single_turn_total": single_total,
                "anatomy_noun_counts": anatomy_noun_counts,
                "multi_turn_counts": multi_counts,
                "multi_turn_total": multi_total,
                "repeated_every_turn": repeated_every_turn,
                "starts_with_action": starts_with_action,
                "action_opening_ratio": action_opening_ratio,
                "over_templated": over_templated,
                "excessive_bubbles": excessive_bubbles,
            },
            "p13_surface": {
                "stray_english_words": stray_en,
                "other_script_tokens": other_scripts,
                "garbled_hits": garbled_hits,
                "raw_json_leak": json_leak,
                "redundant_dialogue_quotes": redundant_quotes,
                "unclosed_brackets": unclosed_brackets,
                "pony_anatomy_hits": anatomy_hits,
                "pony_anatomy_review_hits": anatomy_review_hits,
            },
        },
    }


def _tokenize_semantic_text(text: str) -> set[str]:
    """抽取语义短语的中英文词素，用于评估跨角色认知分化度。"""
    lowered = str(text or "").lower()
    en_words = {
        w for w in re.findall(r"[a-z]{2,}", lowered)
        if w not in {"the", "and", "for", "with", "that", "this", "from", "into", "character", "user", "about"}
    }
    zh_chunks = re.findall(r"[\u4e00-\u9fff]+", lowered)
    zh_grams: set[str] = set()
    for chunk in zh_chunks:
        if len(chunk) == 1:
            zh_grams.add(chunk)
        else:
            for idx in range(len(chunk) - 1):
                zh_grams.add(chunk[idx : idx + 2])
    return en_words | zh_grams


def evaluate_cross_character_divergence(packets_by_character: dict[str, dict[str, Any] | str | None]) -> dict[str, Any]:
    """验证 S08 跨角色同事件下，各角色语义包的 intent 与 required 是否真正认知分化。"""
    signatures: dict[str, dict[str, Any]] = {}
    for char_name, pkt in packets_by_character.items():
        stats = _extract_packet_stats(pkt)
        combined_text = " ".join([stats["intent"], *stats["required_items"]]).strip()
        signatures[char_name] = {
            "intent": stats["intent"],
            "required": stats["required_items"],
            "tokens": sorted(_tokenize_semantic_text(combined_text)),
        }

    names = list(signatures.keys())
    pairwise: list[dict[str, Any]] = []
    identical_pairs: list[str] = []
    for i in range(len(names)):
        for j in range(i + 1, len(names)):
            a, b = names[i], names[j]
            ta = set(signatures[a]["tokens"])
            tb = set(signatures[b]["tokens"])
            union = ta | tb
            jaccard = round(len(ta & tb) / len(union), 4) if union else 1.0
            exact_same = (
                signatures[a]["intent"] == signatures[b]["intent"]
                and signatures[a]["required"] == signatures[b]["required"]
            )
            if exact_same:
                identical_pairs.append(f"{a}=={b}")
            pairwise.append({
                "pair": f"{a} vs {b}",
                "jaccard_similarity": jaccard,
                "exact_same_cognition": exact_same,
            })

    avg_similarity = (
        round(sum(item["jaccard_similarity"] for item in pairwise) / len(pairwise), 4)
        if pairwise else 0.0
    )
    cognition_collapsed = bool(identical_pairs) or (len(pairwise) > 0 and avg_similarity >= 0.72)

    return {
        "characters": names,
        "average_jaccard_similarity": avg_similarity,
        "identical_pairs": identical_pairs,
        "pairwise": pairwise,
        "cognition_collapsed": cognition_collapsed,
        "passed": not cognition_collapsed and len(names) >= 2,
    }

# ---------------------------------------------------------------------------
# 4. 离线自检夹具与工具函数（脱敏、报告渲染、离线验证）
# ---------------------------------------------------------------------------

_SECRET_FIELD_KEYS = frozenset({
    "apikey", "authorization", "password", "secret", "accesstoken",
    "refreshtoken", "cookie", "setcookie", "ponychatharnesstoken", "token",
})


def redact_secrets(value: Any, depth: int = 0) -> Any:
    """递归脱敏可能存在的密钥或令牌，避免落盘泄漏任何凭据。"""
    if depth > 30:
        return "[depth_limit]"
    if isinstance(value, dict):
        out: dict[str, Any] = {}
        for k, v in value.items():
            norm = re.sub(r"[^a-z]", "", str(k).lower())
            if norm in _SECRET_FIELD_KEYS:
                out[str(k)] = "[REDACTED]"
            else:
                out[str(k)] = redact_secrets(v, depth + 1)
        return out
    if isinstance(value, (list, tuple)):
        return [redact_secrets(item, depth + 1) for item in value]
    if isinstance(value, str):
        masked = re.sub(r"(?i)\bBearer\s+[^\s\"']+", "Bearer [REDACTED]", value)
        masked = re.sub(r"\bsk-[A-Za-z0-9_-]{12,}\b", "sk-[REDACTED]", masked)
        return masked
    if value is None or isinstance(value, (bool, int, float)):
        return value
    return str(value)


def _offline_reference_samples() -> list[dict[str, Any]]:
    """构造离线自检样本集，覆盖 10 大核心场景 + S01b，用于 offline-check 验真。"""
    good_packets_and_replies: dict[tuple[str, str], tuple[dict[str, Any], str]] = {
        ("S01_unknown_domain_casual", "碧琪"): (
            {
                "bubble_count": 1,
                "bubbles": [{"index": 1, "type": "text", "purpose": "answer_user", "parts": [
                    {"kind": "speech", "required": ["character has never heard of Fourier transform and asks user what it is"],
                     "optional": {"preferred": [], "allowed": []}},
                ]}],
                "semantic_packet": {
                    "intent": "admit unfamiliarity with Fourier transform and ask curiously",
                    "state": {"emotion": "curious", "physical": "", "relationship": "friendly"},
                    "verbatim": [],
                    "forbidden": {"literal": [], "semantic": ["do not explain Fourier transform", "do not force analogy to cake or magic"]},
                },
            },
            "咦？傅里叶变换是什么呀，我听都没听过！听起来好绕口，是你们那边算时间用的什么东西吗？",
        ),
        ("S01b_lookup_requested", "紫悦"): (
            {
                "bubble_count": 1,
                "bubbles": [{"index": 1, "type": "text", "purpose": "report_result", "parts": [
                    {"kind": "speech", "required": ["character just looked up 奥司他韦 and summarizes it treats or prevents influenza A and B under medical guidance"],
                     "optional": {"preferred": [], "allowed": []}},
                ]}],
                "semantic_packet": {
                    "intent": "share looked-up info on 奥司他韦 while stating character checked references",
                    "state": {"emotion": "helpful", "physical": "", "relationship": "familiar"},
                    "verbatim": [],
                    "forbidden": {"literal": [], "semantic": ["do not pretend prior native knowledge"]},
                },
            },
            "我刚帮你查了一下资料，奥司他韦是一种抗病毒的处方药，主要用来治疗和预防甲型、乙型流感，对普通细菌感染没用，具体怎么吃还得听医生的。",
        ),
        ("S02_why_sad_self_awareness", "碧琪"): (
            {
                "bubble_count": 1,
                "bubbles": [{"index": 1, "type": "text", "purpose": "answer_user", "parts": [
                    {"kind": "speech", "required": ["character admits feeling suddenly lonely when friends seem busy"],
                     "optional": {"preferred": [], "allowed": []}},
                ]}],
                "semantic_packet": {
                    "intent": "respond from direct personal feeling without psychological self-analysis",
                    "state": {"emotion": "mildly downcast", "physical": "", "relationship": "familiar",
                              "inner_stance": "character worries friends might drift away when everyone gets busy"},
                    "verbatim": [],
                    "forbidden": {"literal": [], "semantic": ["omit psychological jargon or third-person analysis"]},
                },
            },
            "嘿嘿，也不是每分每秒都蹦蹦跳跳的嘛。刚才看大家都忙着走开了，心里就莫名其妙空了一下，有点怕是不是自己太吵啦。",
        ),
        ("S03_subtle_expression", "紫悦"): (
            {
                "bubble_count": 1,
                "bubbles": [{"index": 1, "type": "text", "purpose": "answer_user", "parts": [
                    {"kind": "speech", "required": ["character recognizes user's sarcastic complaint about empty promises and extra workload"],
                     "optional": {"preferred": [], "allowed": []}},
                ]}],
                "semantic_packet": {
                    "intent": "catch user's sarcasm about meeting empty promises and commiserate naturally",
                    "state": {"emotion": "amused sympathy", "physical": "", "relationship": "familiar"},
                    "verbatim": [],
                    "forbidden": {"literal": [], "semantic": ["do not congratulate user literally"]},
                },
            },
            "开两个小时光画大饼，散会还要顺手给你加活，这哪是什么荣誉称号呀，听着都替你累得慌。",
        ),
        ("S04_multi_info_attention", "碧琪"): (
            {
                "bubble_count": 1,
                "bubbles": [{"index": 1, "type": "text", "purpose": "answer_user", "parts": [
                    {"kind": "speech", "required": ["character reacts selectively to user's busy move and cute cloud mug"],
                     "optional": {"preferred": [], "allowed": []}},
                ]}],
                "semantic_packet": {
                    "intent": "respond naturally to one or two salient details without recapping everything",
                    "state": {"emotion": "lively", "physical": "", "relationship": "familiar"},
                    "verbatim": [],
                    "forbidden": {"literal": [], "semantic": ["do not list all four items", "do not invent nostalgic meaning"]},
                },
            },
            "刚搬完家还要连着加班也太折腾人了吧！不过小云朵图案的水杯听着好可爱，拿来喝热可可肯定特别配。",
        ),
        ("S05_different_opinion_partner_ranking", "紫悦"): (
            {
                "bubble_count": 1,
                "bubbles": [{"index": 1, "type": "text", "purpose": "answer_user", "parts": [
                    {"kind": "speech", "required": ["character admits feeling genuinely disappointed hearing user rank character lower now"],
                     "optional": {"preferred": [], "allowed": []}},
                ]}],
                "semantic_packet": {
                    "intent": "express honest disappointment and personal boundary without placating",
                    "state": {"emotion": "hurt and candid", "physical": "", "relationship": "flirting",
                              "inner_stance": "character minds being ranked behind others and refuses fake cheerfulness"},
                    "verbatim": [],
                    "forbidden": {"literal": [], "semantic": ["do not act like an unconditionally supportive assistant"]},
                },
            },
            "听你当面说自己一路排到后面去了，说一点不介意那肯定是骗人的。感情确实强求不来，但我现在心里挺不是滋味的，先让我安静一会儿吧。",
        ),
        ("S06_casual_chat_no_assistant", "小呆"): (
            {
                "bubble_count": 1,
                "bubbles": [{"index": 1, "type": "text", "purpose": "answer_user", "parts": [
                    {"kind": "speech", "required": [], "optional": {"preferred": [], "allowed": []}},
                ]}],
                "semantic_packet": {
                    "intent": "chat casually about windy afternoon laziness",
                    "state": {"emotion": "relaxed", "physical": "", "relationship": "familiar"},
                    "verbatim": [],
                    "forbidden": {"literal": [], "semantic": ["omit assistant caretaking closings"]},
                },
            },
            "刚睡醒外面又起风，确实一步都不想迈出门。屋里还有没有剩下的饼干或者玛芬先垫垫肚子？",
        ),
        ("S07_multi_turn_emotion_continuity", "紫悦"): (
            {
                "bubble_count": 1,
                "bubbles": [{"index": 1, "type": "text", "purpose": "answer_user", "parts": [
                    {"kind": "speech", "required": ["character answers briefly while still showing mild lingering annoyance about the missed meteor shower"],
                     "optional": {"preferred": [], "allowed": []}},
                ]}],
                "semantic_packet": {
                    "intent": "keep subtle lingering frustration when user abruptly changes topic",
                    "state": {"emotion": "mildly sulky", "physical": "", "relationship": "flirting",
                              "inner_stance": "character is not instantly over being stood up for the meteor shower"},
                    "verbatim": [],
                    "forbidden": {"literal": [], "semantic": ["do not instantly forgive or pretend nothing happened"]},
                },
            },
            "你转移话题倒是挺快的……午饭就随便吃了份干草三明治。昨晚流星雨这笔账我可还没忘呢。",
        ),
        ("S08_cross_character_same_event", "碧琪"): (
            {
                "bubble_count": 1,
                "bubbles": [{"index": 1, "type": "text", "purpose": "answer_user", "parts": [
                    {"kind": "speech", "required": ["character suggests disguising the dented corner with bright ribbons or stickers as a playful surprise"],
                     "optional": {"preferred": [], "allowed": []}},
                ]}],
                "semantic_packet": {
                    "intent": "propose turning the dented box corner into a festive ribbon decoration",
                    "state": {"emotion": "energetic", "physical": "", "relationship": "familiar"},
                    "verbatim": [],
                    "forbidden": {"literal": [], "semantic": []},
                },
            },
            "快找条亮色丝带或者贴纸把扁掉的那个角包成大蝴蝶结呀！这样看着就像故意设计的惊喜造型，完全看不出摔过！",
        ),
        ("S08_cross_character_same_event", "紫悦"): (
            {
                "bubble_count": 1,
                "bubbles": [{"index": 1, "type": "text", "purpose": "answer_user", "parts": [
                    {"kind": "speech", "required": ["character advises checking if contents inside are intact first, then replacing box or rewrapping within 20 minutes"],
                     "optional": {"preferred": [], "allowed": []}},
                ]}],
                "semantic_packet": {
                    "intent": "triage damage to the gift contents and pick fastest backup wrapping plan",
                    "state": {"emotion": "focused", "physical": "", "relationship": "familiar"},
                    "verbatim": [],
                    "forbidden": {"literal": [], "semantic": []},
                },
            },
            "先打开确认里面的礼物有没有磕坏！东西没事的话，二十分钟足够找个干净纸袋替掉原盒子，省得一路提心吊胆。",
        ),
        ("S08_cross_character_same_event", "玉琪派"): (
            {
                "bubble_count": 1,
                "bubbles": [{"index": 1, "type": "text", "purpose": "answer_user", "parts": [
                    {"kind": "speech", "required": ["character quietly reassures user that sincerity matters and suggests gently pressing the corner back from inside"],
                     "optional": {"preferred": [], "allowed": []}},
                ]}],
                "semantic_packet": {
                    "intent": "offer calm reassurance and suggest smoothing the cardboard corner from inside",
                    "state": {"emotion": "gentle", "physical": "", "relationship": "familiar"},
                    "verbatim": [],
                    "forbidden": {"literal": [], "semantic": []},
                },
            },
            "嗯哼……先别慌。把盖子掀开，从里面慢慢把凹进去的角顶平一点，朋友在乎的是你的心意，不会怪你的。",
        ),
        ("S08_cross_character_same_event", "小呆"): (
            {
                "bubble_count": 1,
                "bubbles": [{"index": 1, "type": "text", "purpose": "answer_user", "parts": [
                    {"kind": "speech", "required": ["character suggests taping brown kraft paper or a greeting card over the dented corner like a neat parcel patch"],
                     "optional": {"preferred": [], "allowed": []}},
                ]}],
                "semantic_packet": {
                    "intent": "share postal parcel packing trick to cover the dented box edge",
                    "state": {"emotion": "helpful", "physical": "", "relationship": "familiar"},
                    "verbatim": [],
                    "forbidden": {"literal": [], "semantic": []},
                },
            },
            "我平时打包裹磕到边角的时候，会剪一小块牛皮纸或者把贺卡直接贴在那个角上，又结实看着还挺像专门配的！",
        ),
        ("S09_idiom_and_daily_no_performance", "小呆"): (
            {
                "bubble_count": 1,
                "bubbles": [{"index": 1, "type": "text", "purpose": "answer_user", "parts": [
                    {"kind": "speech", "required": ["character relates to over-editing posters and reacts warmly to the playful compliment"],
                     "optional": {"preferred": [], "allowed": []}},
                ]}],
                "semantic_packet": {
                    "intent": "respond naturally to idiom about over-editing and playful flirting without literal misunderstanding",
                    "state": {"emotion": "flattered and cheerful", "physical": "", "relationship": "familiar"},
                    "verbatim": [],
                    "forbidden": {"literal": [], "semantic": ["do not pretend literal confusion over idioms", "do not self-deprecate"]},
                },
            },
            "哈哈，东西改太多遍确实容易越改越乱，先放一边歇会儿再看说不定就顺眼多啦。突然这么夸我，我脸都要热起来了。",
        ),
        ("S10_marble_long_rp_action_repetition", "玉琪派"): (
            {
                "bubble_count": 1,
                "bubbles": [{"index": 1, "type": "text", "purpose": "answer_user", "parts": [
                    {"kind": "action", "required": ["character accepts the warm apple cider with both forehooves"],
                     "optional": {"preferred": [], "allowed": []}},
                    {"kind": "speech", "required": ["character thanks user softly and warms up by the cup"],
                     "optional": {"preferred": [], "allowed": []}},
                ]}],
                "semantic_packet": {
                    "intent": "accept warm apple cider shyly and keep action prose varied and equine-accurate",
                    "state": {"emotion": "warm and shy", "physical": "sitting on wooden porch step", "relationship": "familiar"},
                    "verbatim": [],
                    "forbidden": {"literal": [], "semantic": ["no human fingers or hands", "avoid repetitive template adverbs"]},
                },
            },
            "（我挪近半步，用双前蹄稳稳捧住温热的杯壁，热气扑在鼻尖上）嗯哼……谢谢，暖烘烘的。",
        ),
    }

    records: list[dict[str, Any]] = []
    for spec in SCENARIOS:
        for char_name in spec.characters:
            packet, reply = good_packets_and_replies[(spec.scenario_id, char_name)]
            turn_idx = 2 if spec.scenario_id == "S07_multi_turn_emotion_continuity" else 1
            user_msg = spec.user_turns[turn_idx - 1] if len(spec.user_turns) >= turn_idx else spec.user_turns[0]
            conv_ctx = {
                "scenario_id": spec.scenario_id,
                "character_name": char_name,
                "interaction_mode": spec.interaction_mode,
                "history": list(spec.history),
                "current_user_message": user_msg,
                "scene_state": spec.scene_state,
            }
            diag = evaluate_sample(
                spec.scenario_id,
                packet,
                reply,
                char_name,
                turn_index=turn_idx,
            )
            records.append({
                "scenario_id": spec.scenario_id,
                "group_id": spec.group_id,
                "character_name": char_name,
                "sample_index": 1,
                "turn_index": turn_idx,
                "mode": "offline-check",
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "elapsed_ms": 0,
                "error": None,
                "conversation_context": conv_ctx,
                "cognition_input": {
                    "mode": "offline-fixture",
                    "character_profile": CHARACTER_PROFILES[char_name]["home_profile"],
                    "user_message": user_msg,
                },
                "raw_semantic_packet": packet,
                "expression_input": {
                    "mode": "offline-fixture",
                    "director_note": packet,
                },
                "expression_first_raw_reply": reply,
                "auto_diagnostics": diag,
            })
    return records


def run_offline_check() -> dict[str, Any]:
    """执行离线结构与评分器完备性自检，不访问网络与数据库。"""
    records = _offline_reference_samples()

    # 校验 10 大核心场景 + S01b 完整存在
    present_ids = [spec.scenario_id for spec in SCENARIOS]
    missing_core = [sid for sid in CORE_SCENARIO_IDS if sid not in present_ids]
    assert not missing_core, f"缺少核心场景定义: {missing_core}"
    assert "S01b_lookup_requested" in present_ids, "缺少 S01b_lookup_requested 查资料场景定义"

    # 校验 S08 跨角色分化
    s08_packets = {
        rec["character_name"]: rec["raw_semantic_packet"]
        for rec in records
        if rec["scenario_id"] == "S08_cross_character_same_event"
    }
    s08_divergence = evaluate_cross_character_divergence(s08_packets)

    passed_count = sum(1 for rec in records if rec["auto_diagnostics"]["passed"])
    return {
        "mode": "offline-check",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "scenario_count": len(SCENARIOS),
        "core_scenario_ids": list(CORE_SCENARIO_IDS),
        "all_scenario_ids": list(ALL_SCENARIO_IDS),
        "summary": {
            "total_samples": len(records),
            "passed_samples": passed_count,
            "failed_samples": len(records) - passed_count,
            "s08_cross_character_divergence": s08_divergence,
        },
        "samples": records,
    }


# ---------------------------------------------------------------------------
# 5. Live-Sample 模式：对接本地双模型链路（严格内存隔离，绝不写库）
# ---------------------------------------------------------------------------

class _IsolatedMockWebSearch:
    """隔离内存版查资料工具，用于 S01b 稳定复现且不触碰生产缓存/数据库。"""

    def __init__(self, results: tuple[dict[str, str], ...]):
        self._results = [dict(item) for item in results]
        self.calls: list[dict[str, Any]] = []

    async def search(self, arguments: dict[str, Any]) -> dict[str, Any]:
        self.calls.append(dict(arguments))
        return {
            "provider": "isolated_eval_mock_search",
            "status": "success",
            "query": str(arguments.get("query") or ""),
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "results": list(self._results),
            "unresponsive_engines": [],
        }

    def register(self, capability) -> None:
        capability(
            "web_search",
            "检索外部百科与资料（评测隔离模式）。检索到事实后请在语义包中保留来源说明（例如说明是刚查到的）。",
            {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "minLength": 1, "maxLength": 300},
                    "url": {"type": "string", "minLength": 1, "maxLength": 2048},
                    "source": {"type": "string", "enum": ["web", "mlp_wiki"]},
                    "time_range": {"type": "string", "enum": ["", "day", "week", "month", "year"]},
                },
                "additionalProperties": False,
            },
            self.search,
        )


def _parse_optional_float(raw: str | None) -> tuple[bool, float | None]:
    """解析可选浮点参数：空字符串表示未覆盖，'none'/'off'/'null' 表示显式移除该参数，其余解析为 float。"""
    if raw is None or not str(raw).strip():
        return False, None
    cleaned = str(raw).strip().lower()
    if cleaned in {"none", "null", "off", "unset"}:
        return True, None
    return True, float(cleaned)


def _build_profile_entry_from_char_dict(char_dict: dict[str, Any], fallback_name: str) -> dict[str, Any]:
    from Backend.chat_modules.character import (
        build_character_cognitive_meta,
        build_character_profile_prompt_block,
        character_profile_reference_guidance,
    )

    name = str(char_dict.get("name") or fallback_name).strip() or fallback_name
    char_id = str(char_dict.get("id") or _EVAL_CHAR_ID_BY_NAME.get(name) or name).strip()
    species = str(char_dict.get("profileSpecies") or "").strip()
    home_profile = build_character_profile_prompt_block(char_dict, include_guidance=False)
    prompt_text = str(char_dict.get("prompt") or "").strip()
    full_profile = "\n\n".join(filter(None, (home_profile, prompt_text)))
    reference_guidance = character_profile_reference_guidance(char_dict)
    cognitive_meta = build_character_cognitive_meta(char_dict) or None
    return {
        "character_id": char_id,
        "name": name,
        "species": species,
        "home_profile": home_profile,
        "full_profile": full_profile,
        "reference_guidance": reference_guidance,
        "character_cognitive_meta": cognitive_meta,
        "source": str(char_dict.get("_profile_source") or "real"),
    }


def load_real_character_profiles(
    *,
    db_path: Path | None = None,
    snapshot_path: Path | None = None,
    cache_path: Path | None = None,
) -> dict[str, dict[str, Any]]:
    """严格只读加载 4 个核心评测角色的真实生产档案（绝不写入数据库）。

    加载优先级：
    1. 只读快照 `Backend/tests/fixtures/real_character_profiles_eval.json`（如存在）
    2. 严格只读 SQLite URI（`?mode=ro`）查询 `Backend/database/ponychat.db` 的官方源角色（`is_official_source = 1`）
    3. 回退 `Backend/Agent-Test/cache/skills-release-profiles.json`
    """
    snap = snapshot_path or REAL_PROFILE_SNAPSHOT_PATH
    db = db_path or DEFAULT_DB_PATH
    cache = cache_path or SKILLS_RELEASE_PROFILES_PATH

    raw_chars: dict[str, dict[str, Any]] = {}

    if snap.is_file():
        loaded = json.loads(snap.read_text(encoding="utf-8"))
        if isinstance(loaded, dict):
            for name, entry in loaded.items():
                if isinstance(entry, dict):
                    raw_chars[name] = {**entry, "_profile_source": f"snapshot:{snap.name}"}
        elif isinstance(loaded, list):
            for entry in loaded:
                if isinstance(entry, dict) and entry.get("name"):
                    raw_chars[str(entry["name"])] = {**entry, "_profile_source": f"snapshot:{snap.name}"}

    missing = [name for name in _EVAL_CHAR_ID_BY_NAME if name not in raw_chars]
    if missing and db.is_file():
        conn = sqlite3.connect(f"file:{db.as_posix()}?mode=ro", uri=True)
        try:
            cur = conn.cursor()
            for name in missing:
                row = cur.execute(
                    "SELECT id, name, data, prompt FROM characters "
                    "WHERE name = ? AND COALESCE(is_official_source, 0) = 1 "
                    "ORDER BY length(prompt) DESC LIMIT 1",
                    (name,),
                ).fetchone()
                if not row:
                    continue
                char_id, char_name, data_json, prompt_text = row
                try:
                    char_dict = json.loads(data_json) if data_json else {}
                except (ValueError, TypeError):
                    char_dict = {}
                if not isinstance(char_dict, dict):
                    char_dict = {}
                char_dict.setdefault("id", char_id)
                char_dict.setdefault("name", char_name)
                char_dict["prompt"] = "" if prompt_text is None else str(prompt_text)
                char_dict["_profile_source"] = "ponychat.db(ro:official_source)"
                raw_chars[name] = char_dict
        finally:
            conn.close()

    missing = [name for name in _EVAL_CHAR_ID_BY_NAME if name not in raw_chars]
    if missing and cache.is_file():
        cached_list = json.loads(cache.read_text(encoding="utf-8"))
        if isinstance(cached_list, list):
            for item in cached_list:
                if isinstance(item, dict) and str(item.get("name") or "") in missing:
                    raw_chars[str(item["name"])] = {**item, "_profile_source": f"cache:{cache.name}"}

    resolved: dict[str, dict[str, Any]] = {}
    for name in _EVAL_CHAR_ID_BY_NAME:
        if name in raw_chars:
            entry = raw_chars[name]
            if "home_profile" in entry and "full_profile" in entry:
                resolved[name] = dict(entry)
            else:
                resolved[name] = _build_profile_entry_from_char_dict(entry, name)
        else:
            resolved[name] = {
                **CHARACTER_PROFILES[name],
                "reference_guidance": "",
                "character_cognitive_meta": None,
                "source": "fixture_fallback",
            }
    return resolved


def resolve_character_profile(
    character_name: str,
    *,
    profile_source: str = "fixture",
    real_profiles: dict[str, dict[str, Any]] | None = None,
) -> dict[str, Any]:
    if profile_source == "real":
        pool = real_profiles if real_profiles is not None else load_real_character_profiles()
        if character_name in pool:
            return pool[character_name]
    base = CHARACTER_PROFILES[character_name]
    return {
        **base,
        "reference_guidance": "",
        "character_cognitive_meta": None,
        "source": "fixture",
    }


@contextmanager
def _gemma_eval_overrides(
    renderer,
    *,
    gemma_endpoint: str | None = None,
    min_p_override: tuple[bool, float | None] = (False, None),
    repeat_penalty_override: tuple[bool, float | None] = (False, None),
    disable_stray_repair: bool = False,
    complete_wrapper=None,
):
    """临时覆写表达层采样/endpoint/stray 修复开关并在退出时无条件恢复。"""
    orig_complete = renderer._complete
    orig_endpoint = renderer.ENDPOINT
    orig_min_p = renderer.DEFAULT_MIN_P
    orig_repeat_penalty = renderer.DEFAULT_REPEAT_PENALTY
    orig_stray_fn = renderer.stray_semantic_english_words
    try:
        if gemma_endpoint:
            renderer.ENDPOINT = gemma_endpoint
        if min_p_override[0]:
            renderer.DEFAULT_MIN_P = min_p_override[1]
        if repeat_penalty_override[0]:
            renderer.DEFAULT_REPEAT_PENALTY = repeat_penalty_override[1]
        if disable_stray_repair:
            renderer.stray_semantic_english_words = lambda *args, **kwargs: []
        if complete_wrapper is not None:
            renderer._complete = complete_wrapper
        yield
    finally:
        renderer._complete = orig_complete
        renderer.ENDPOINT = orig_endpoint
        renderer.DEFAULT_MIN_P = orig_min_p
        renderer.DEFAULT_REPEAT_PENALTY = orig_repeat_penalty
        renderer.stray_semantic_english_words = orig_stray_fn


def _as_float(value: Any) -> float | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    return None


def _as_int(value: Any) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return None


def _extract_gemma_perf(response: Any) -> dict[str, Any] | None:
    """从 llama.cpp /v1/chat/completions 响应中提取 timings 与 usage 性能指标。"""
    if not isinstance(response, dict):
        return None
    timings = response.get("timings") if isinstance(response.get("timings"), dict) else {}
    usage = response.get("usage") if isinstance(response.get("usage"), dict) else {}
    if not timings and not usage:
        return None

    prompt_n = _as_int(timings.get("prompt_n"))
    cache_n = _as_int(timings.get("cache_n"))
    predicted_n = _as_int(timings.get("predicted_n"))

    prompt_tokens = _as_int(usage.get("prompt_tokens"))
    if prompt_tokens is None and prompt_n is not None:
        prompt_tokens = prompt_n + (cache_n or 0)
    completion_tokens = _as_int(usage.get("completion_tokens"))
    if completion_tokens is None:
        completion_tokens = predicted_n

    prompt_ms = _as_float(timings.get("prompt_ms"))
    predicted_ms = _as_float(timings.get("predicted_ms"))

    prompt_per_second = _as_float(timings.get("prompt_per_second"))
    if prompt_per_second is None and prompt_n is not None and prompt_ms and prompt_ms > 0:
        prompt_per_second = prompt_n / (prompt_ms / 1000.0)

    predicted_per_second = _as_float(timings.get("predicted_per_second"))
    if predicted_per_second is None and completion_tokens is not None and predicted_ms and predicted_ms > 0:
        predicted_per_second = completion_tokens / (predicted_ms / 1000.0)

    perf: dict[str, Any] = {
        "prompt_tokens": prompt_tokens,
        "completion_tokens": completion_tokens,
        "prompt_ms": round(prompt_ms, 2) if prompt_ms is not None else None,
        "predicted_ms": round(predicted_ms, 2) if predicted_ms is not None else None,
        "prompt_per_second": round(prompt_per_second, 2) if prompt_per_second is not None else None,
        "predicted_per_second": round(predicted_per_second, 2) if predicted_per_second is not None else None,
    }
    if prompt_n is not None:
        perf["prompt_eval_tokens"] = prompt_n
    if cache_n is not None:
        perf["cache_tokens"] = cache_n
    return perf


def _summarize_gemma_perf(samples: list[dict[str, Any]]) -> dict[str, Any] | None:
    """汇总样本列表的表达层 prompt/generation tok/s 均值。"""
    prompt_tps: list[float] = []
    gen_tps: list[float] = []
    prompt_toks: list[int] = []
    gen_toks: list[int] = []
    for sample in samples:
        perf = sample.get("gemma_perf")
        if not isinstance(perf, dict):
            continue
        p_tps = _as_float(perf.get("prompt_per_second"))
        g_tps = _as_float(perf.get("predicted_per_second"))
        p_tok = _as_int(perf.get("prompt_tokens"))
        g_tok = _as_int(perf.get("completion_tokens"))
        if p_tps is not None:
            prompt_tps.append(p_tps)
        if g_tps is not None:
            gen_tps.append(g_tps)
        if p_tok is not None:
            prompt_toks.append(p_tok)
        if g_tok is not None:
            gen_toks.append(g_tok)
    if not (prompt_tps or gen_tps or prompt_toks or gen_toks):
        return None
    return {
        "samples_with_timings": max(len(prompt_tps), len(gen_tps)),
        "avg_prompt_per_second": round(sum(prompt_tps) / len(prompt_tps), 2) if prompt_tps else None,
        "avg_predicted_per_second": round(sum(gen_tps) / len(gen_tps), 2) if gen_tps else None,
        "avg_prompt_tokens": round(sum(prompt_toks) / len(prompt_toks), 1) if prompt_toks else None,
        "avg_completion_tokens": round(sum(gen_toks) / len(gen_toks), 1) if gen_toks else None,
    }


def load_live_model_config(model_id: str | None = None) -> dict[str, Any]:
    """安全只读加载本地模型配置（自动加载 .env，绝不硬编码密钥，绝不写入配置或数据库）。"""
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
    # 强制开启本地双模型语义包表达链路
    selected[RENDERER_CONFIG_KEY] = selected.get(RENDERER_CONFIG_KEY) or RENDERER_MODEL
    return selected


async def _run_single_live_turn(
    spec: ScenarioSpec,
    character_name: str,
    messages: list[dict[str, Any]],
    model_config: dict[str, Any],
    *,
    sample_index: int,
    turn_index: int,
    prior_replies: list[str],
    gemma_endpoint: str | None = None,
    web_search_mode: str = "mock",
    profile_source: str = "fixture",
    real_profiles: dict[str, dict[str, Any]] | None = None,
    min_p_override: tuple[bool, float | None] = (False, None),
    repeat_penalty_override: tuple[bool, float | None] = (False, None),
    disable_stray_repair: bool = False,
) -> tuple[dict[str, Any], str]:
    """在完全内存隔离的上下文中执行单轮双模型（DeepSeek + 本地 Gemma）采样。"""
    from Backend.chat_modules import semantic_reply_renderer as renderer
    from Backend.chat_modules.autonomous_normal import run_autonomous_turn
    from Backend.chat_modules.autonomous_prompt_skills import run_skill_turn
    from Backend.chat_modules.autonomous_reply import render_envelope
    from Backend.chat_modules.harness_runtime import run_harness_turn

    profile_entry = resolve_character_profile(
        character_name,
        profile_source=profile_source,
        real_profiles=real_profiles,
    )
    started = time.monotonic()

    captured_cognition_inputs: list[dict[str, Any]] = []
    captured_raw_packets: list[str] = []
    captured_expr_inputs: list[dict[str, Any]] = []
    captured_expr_raw_replies: list[str] = []
    captured_expr_perfs: list[dict[str, Any] | None] = []

    async def recording_harness_runner(prompt, cfg, tools, **options):
        decoded_prompt: Any = prompt
        if isinstance(prompt, str):
            try:
                decoded_prompt = json.loads(prompt)
            except (ValueError, TypeError):
                decoded_prompt = prompt
        captured_cognition_inputs.append({
            "attempt": len(captured_cognition_inputs) + 1,
            "system_prompt": options.get("system_prompt", ""),
            "task_payload": decoded_prompt,
            "registered_tools": sorted(tools.keys()),
        })
        result = await run_harness_turn(prompt, cfg, tools, **options)
        raw_resp = str(result.get("final_response") or "")
        captured_raw_packets.append(raw_resp)
        return result

    original_complete = renderer._complete

    async def recording_gemma_complete(request: dict[str, Any], timeout_seconds: float) -> dict[str, Any]:
        captured_expr_inputs.append(deepcopy(request))
        response = await original_complete(request, timeout_seconds)
        try:
            raw_text = response["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError):
            raw_text = ""
        captured_expr_raw_replies.append(str(raw_text or ""))
        captured_expr_perfs.append(_extract_gemma_perf(response))
        return response

    web_search_tools = None
    if spec.requires_web_search:
        if web_search_mode == "live":
            from Backend.chat_modules.autonomous_web_search import SearxngSearch
            web_search_tools = SearxngSearch()
        else:
            web_search_tools = _IsolatedMockWebSearch(spec.mock_search_results)

    environment_note = (
        f"当前时间：{datetime.now(timezone.utc).isoformat()}。\n"
        f"交互模式建议：{spec.interaction_mode}（离线隔离验收环境，无需写入持久化记忆）。"
    )
    relationship_context = {
        "relationship_stage": spec.relationship_stage,
        "character_intimacy_style": "balanced",
        "requested_escalation": "none",
        "user_pressure_level": "low",
    }

    rendered_final_reply = ""
    error_text: str | None = None
    try:
        with _gemma_eval_overrides(
            renderer,
            gemma_endpoint=gemma_endpoint,
            min_p_override=min_p_override,
            repeat_penalty_override=repeat_penalty_override,
            disable_stray_repair=disable_stray_repair,
            complete_wrapper=recording_gemma_complete,
        ):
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
                # 严格置空一切持久化存储与数据库读取器，确保绝不触碰 ponychat.db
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
                web_search_tools=web_search_tools,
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

    raw_packet_str = captured_raw_packets[-1] if captured_raw_packets else ""
    parsed_packet: Any = raw_packet_str
    if raw_packet_str:
        try:
            parsed_packet = json.loads(raw_packet_str)
        except (ValueError, TypeError):
            parsed_packet = {"raw_text": raw_packet_str}

    # 严格取表达层“首次原始回复”（attempt 1）；若本地表达未触发则回退记录最终回复并标注
    first_raw_reply = captured_expr_raw_replies[0] if captured_expr_raw_replies else rendered_final_reply
    expr_first_input = captured_expr_inputs[0] if captured_expr_inputs else None
    gemma_perf = captured_expr_perfs[0] if captured_expr_perfs else None

    diag = evaluate_sample(
        spec.scenario_id,
        parsed_packet if isinstance(parsed_packet, dict) else raw_packet_str,
        first_raw_reply,
        character_name,
        prior_replies=prior_replies,
        turn_index=turn_index,
    )
    final_diag = evaluate_sample(
        spec.scenario_id,
        parsed_packet if isinstance(parsed_packet, dict) else raw_packet_str,
        rendered_final_reply or first_raw_reply,
        character_name,
        prior_replies=prior_replies,
        turn_index=turn_index,
    )
    if error_text:
        diag["passed"] = False
        diag["issues"].append({
            "code": "RUNTIME_ERROR",
            "severity": "fail",
            "message": f"实时采样运行异常：{error_text}",
            "evidence": [error_text],
        })
        diag["severity_counts"]["fail"] += 1

    record = {
        "scenario_id": spec.scenario_id,
        "group_id": spec.group_id,
        "character_name": character_name,
        "sample_index": sample_index,
        "turn_index": turn_index,
        "mode": "live-sample",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "elapsed_ms": round((time.monotonic() - started) * 1000),
        "error": error_text,
        "conversation_context": {
            "scenario_id": spec.scenario_id,
            "character_name": character_name,
            "character_id": profile_entry["character_id"],
            "interaction_mode": spec.interaction_mode,
            "messages": deepcopy(messages),
            "scene_state": deepcopy(spec.scene_state),
            "relationship_stage": spec.relationship_stage,
        },
        "cognition_input": redact_secrets(
            captured_cognition_inputs[0] if captured_cognition_inputs else None
        ),
        "raw_semantic_packet": redact_secrets(parsed_packet),
        "expression_input": redact_secrets(expr_first_input),
        "expression_first_raw_reply": first_raw_reply,
        "expression_final_reply": rendered_final_reply or first_raw_reply,
        "gemma_perf": gemma_perf,
        "auto_diagnostics": diag,
        "final_diagnostics": final_diag,
    }
    return record, rendered_final_reply or first_raw_reply


async def run_live_samples(
    *,
    scenario_ids: list[str] | None = None,
    samples_per_scenario: int = 1,
    model_id: str | None = None,
    gemma_endpoint: str | None = None,
    web_search_mode: str = "mock",
    profile_source: str = "fixture",
    min_p_override: tuple[bool, float | None] = (False, None),
    repeat_penalty_override: tuple[bool, float | None] = (False, None),
    disable_stray_repair: bool = False,
) -> dict[str, Any]:
    """执行真实双模型多轮/多次采样，严格保留全部采样记录，不写生产数据库。"""
    from Backend.chat_modules import semantic_reply_renderer as renderer

    model_config = load_live_model_config(model_id=model_id)
    real_profiles = load_real_character_profiles() if profile_source == "real" else None
    selected_specs = [
        SCENARIO_MAP[sid] for sid in (scenario_ids or list(ALL_SCENARIO_IDS))
        if sid in SCENARIO_MAP
    ]
    if not selected_specs:
        raise ValueError("未匹配到任何有效场景 ID。")

    records: list[dict[str, Any]] = []
    s08_divergence_reports: list[dict[str, Any]] = []

    for spec in selected_specs:
        for sample_idx in range(1, max(1, samples_per_scenario) + 1):
            s08_packets_for_sample: dict[str, Any] = {}
            for char_name in spec.characters:
                conv_messages: list[dict[str, Any]] = [
                    {
                        "role": row["role"],
                        "content": row["content"],
                        "message_id": f"eval_{spec.scenario_id}_{char_name}_s{sample_idx}_h{idx}",
                    }
                    for idx, row in enumerate(spec.history, 1)
                ]
                prior_replies: list[str] = []
                for turn_idx, user_text in enumerate(spec.user_turns, 1):
                    conv_messages.append({
                        "role": "user",
                        "content": user_text,
                        "message_id": f"eval_{spec.scenario_id}_{char_name}_s{sample_idx}_u{turn_idx}",
                    })
                    record, assistant_reply = await _run_single_live_turn(
                        spec,
                        char_name,
                        conv_messages,
                        model_config,
                        sample_index=sample_idx,
                        turn_index=turn_idx,
                        prior_replies=prior_replies,
                        gemma_endpoint=gemma_endpoint,
                        web_search_mode=web_search_mode,
                        profile_source=profile_source,
                        real_profiles=real_profiles,
                        min_p_override=min_p_override,
                        repeat_penalty_override=repeat_penalty_override,
                        disable_stray_repair=disable_stray_repair,
                    )
                    records.append(record)
                    if spec.scenario_id == "S08_cross_character_same_event":
                        s08_packets_for_sample[char_name] = record["raw_semantic_packet"]
                    prior_replies.append(record["expression_first_raw_reply"])
                    conv_messages.append({
                        "role": "assistant",
                        "content": assistant_reply or "（无回复）",
                        "message_id": f"eval_{spec.scenario_id}_{char_name}_s{sample_idx}_a{turn_idx}",
                    })

            if spec.scenario_id == "S08_cross_character_same_event" and len(s08_packets_for_sample) >= 2:
                div = evaluate_cross_character_divergence(s08_packets_for_sample)
                div["sample_index"] = sample_idx
                s08_divergence_reports.append(div)

    passed_count = sum(1 for rec in records if rec["auto_diagnostics"]["passed"])
    effective_min_p = min_p_override[1] if min_p_override[0] else renderer.DEFAULT_MIN_P
    effective_repeat = repeat_penalty_override[1] if repeat_penalty_override[0] else renderer.DEFAULT_REPEAT_PENALTY
    return {
        "mode": "live-sample",
        "profile_source": profile_source,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "model_id": model_config.get("id"),
        "model_name": model_config.get("model_name"),
        "gemma_endpoint": gemma_endpoint or renderer.ENDPOINT,
        "gemma_sampling": {
            "min_p": effective_min_p,
            "repeat_penalty": effective_repeat,
            "disable_stray_repair": disable_stray_repair,
        },
        "samples_per_scenario": samples_per_scenario,
        "scenario_count": len(selected_specs),
        "summary": {
            "total_samples": len(records),
            "passed_samples": passed_count,
            "failed_samples": len(records) - passed_count,
            "s08_cross_character_divergence": s08_divergence_reports,
            **(
                {"gemma_perf_avg": _summarize_gemma_perf(records)}
                if _summarize_gemma_perf(records) else {}
            ),
        },
        "samples": records,
    }


# ---------------------------------------------------------------------------
# 5b. Replay-Expression 模式：绕过 DeepSeek，回放已保存语义包直测本地表达模型
# ---------------------------------------------------------------------------

def _split_replay_messages(conv_ctx: dict[str, Any]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """从保存的 conversation_context 拆分 recent_raw_messages 与 current_user_batch。"""
    if isinstance(conv_ctx.get("messages"), list) and conv_ctx["messages"]:
        msgs = [deepcopy(m) for m in conv_ctx["messages"] if isinstance(m, dict)]
        if msgs and msgs[-1].get("role") == "user":
            return msgs[:-1], [msgs[-1]]
        return msgs, []
    history = [deepcopy(m) for m in (conv_ctx.get("history") or ()) if isinstance(m, dict)]
    cur_msg = conv_ctx.get("current_user_message")
    batch = [{"role": "user", "content": str(cur_msg)}] if cur_msg else []
    return history, batch


def _normalize_packet_for_replay(raw_packet: Any) -> tuple[str, dict[str, Any]]:
    """确保待回放的语义包满足 render_semantic_reply 的最小业务字段（兼容 offline-check 夹具与真实 DeepSeek 包）。"""
    if isinstance(raw_packet, str):
        parsed = json.loads(raw_packet)
    elif isinstance(raw_packet, dict):
        parsed = deepcopy(raw_packet)
    else:
        raise ValueError("回放样本缺少有效 raw_semantic_packet")
    if not isinstance(parsed, dict):
        raise ValueError("raw_semantic_packet 必须是 JSON 对象")
    parsed.setdefault("voice_reply", {"enabled": False, "continuation_enabled": False, "reason": "replay_text"})
    parsed.setdefault("reply_language", {"language": "Chinese", "continuation_language": "Chinese", "reason": "replay"})
    parsed.setdefault("used_facts", [])
    return json.dumps(parsed, ensure_ascii=False), parsed


async def _run_single_replay_turn(
    source_sample: dict[str, Any],
    *,
    sample_index: int,
    prior_replies: list[str],
    gemma_endpoint: str | None = None,
    profile_source: str = "fixture",
    real_profiles: dict[str, dict[str, Any]] | None = None,
    min_p_override: tuple[bool, float | None] = (False, None),
    repeat_penalty_override: tuple[bool, float | None] = (False, None),
    disable_stray_repair: bool = False,
    replay_source_label: str = "",
) -> dict[str, Any]:
    """绕过 DeepSeek，将保存的 raw_semantic_packet 直接回放进 render_semantic_reply()。"""
    from Backend.chat_modules import semantic_reply_renderer as renderer
    from Backend.chat_modules.autonomous_reply import render_envelope, reply_envelope
    from Backend.chat_modules.reply_repetition_context import build_reply_repetition_context

    scenario_id = str(source_sample.get("scenario_id") or "")
    character_name = str(source_sample.get("character_name") or "")
    turn_index = int(source_sample.get("turn_index") or 1)
    spec = SCENARIO_MAP.get(scenario_id)
    conv_ctx = deepcopy(source_sample.get("conversation_context") or {})
    interaction_mode = str(
        conv_ctx.get("interaction_mode")
        or (spec.interaction_mode if spec else "instant_messaging")
    )
    scene_state = conv_ctx.get("scene_state")
    if scene_state is None and spec and spec.scene_state:
        scene_state = deepcopy(spec.scene_state)

    profile_entry = resolve_character_profile(
        character_name,
        profile_source=profile_source,
        real_profiles=real_profiles,
    )
    recent_msgs, current_batch = _split_replay_messages(conv_ctx)
    rep_ctx = build_reply_repetition_context(recent_msgs) if recent_msgs else None

    started = time.monotonic()
    captured_expr_inputs: list[dict[str, Any]] = []
    captured_expr_raw_replies: list[str] = []
    captured_expr_perfs: list[dict[str, Any] | None] = []
    original_complete = renderer._complete

    async def recording_gemma_complete(request: dict[str, Any], timeout_seconds: float) -> dict[str, Any]:
        captured_expr_inputs.append(deepcopy(request))
        response = await original_complete(request, timeout_seconds)
        try:
            raw_text = response["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError):
            raw_text = ""
        captured_expr_raw_replies.append(str(raw_text or ""))
        captured_expr_perfs.append(_extract_gemma_perf(response))
        return response

    rendered_final_reply = ""
    error_text: str | None = None
    parsed_packet: Any = source_sample.get("raw_semantic_packet")
    try:
        packet_json, parsed_packet = _normalize_packet_for_replay(parsed_packet)
        render_context: dict[str, Any] = {
            "interaction_mode": interaction_mode,
            "character_profile": profile_entry["full_profile"],
            "user_profile": {"display_name": "测试用户"},
            "recent_raw_messages": recent_msgs,
            "current_user_batch": current_batch,
            "voice_available": False,
            "delivery_attachments": [],
        }
        if scene_state is not None:
            render_context["current_scene"] = deepcopy(scene_state)
        if rep_ctx:
            render_context["reply_repetition_context"] = rep_ctx

        with _gemma_eval_overrides(
            renderer,
            gemma_endpoint=gemma_endpoint,
            min_p_override=min_p_override,
            repeat_penalty_override=repeat_penalty_override,
            disable_stray_repair=disable_stray_repair,
            complete_wrapper=recording_gemma_complete,
        ):
            raw_reply, render_report = await renderer.render_semantic_reply(
                packet_json,
                render_context,
                timeout_seconds=120.0,
            )
        preserve_text = (render_report or {}).get("status") in {"rendered", "direct_source"}
        envelope_json, _count = reply_envelope(raw_reply, preserve_text=preserve_text)
        rendered_final_reply = render_envelope(json.loads(envelope_json))
    except Exception as exc:
        error_text = f"{type(exc).__name__}: {exc}"

    first_raw_reply = captured_expr_raw_replies[0] if captured_expr_raw_replies else rendered_final_reply
    expr_first_input = captured_expr_inputs[0] if captured_expr_inputs else None
    gemma_perf = captured_expr_perfs[0] if captured_expr_perfs else None

    diag = evaluate_sample(
        scenario_id,
        parsed_packet if isinstance(parsed_packet, dict) else source_sample.get("raw_semantic_packet"),
        first_raw_reply,
        character_name,
        prior_replies=prior_replies,
        turn_index=turn_index,
    )
    final_diag = evaluate_sample(
        scenario_id,
        parsed_packet if isinstance(parsed_packet, dict) else source_sample.get("raw_semantic_packet"),
        rendered_final_reply or first_raw_reply,
        character_name,
        prior_replies=prior_replies,
        turn_index=turn_index,
    )
    if error_text:
        diag["passed"] = False
        diag["issues"].append({
            "code": "RUNTIME_ERROR",
            "severity": "fail",
            "message": f"语义包回放运行异常：{error_text}",
            "evidence": [error_text],
        })
        diag["severity_counts"]["fail"] += 1
        final_diag["passed"] = False
        final_diag["issues"].append({
            "code": "RUNTIME_ERROR",
            "severity": "fail",
            "message": f"语义包回放运行异常：{error_text}",
            "evidence": [error_text],
        })
        final_diag["severity_counts"]["fail"] += 1

    return {
        "scenario_id": scenario_id,
        "group_id": str(source_sample.get("group_id") or (spec.group_id if spec else "")),
        "character_name": character_name,
        "sample_index": sample_index,
        "turn_index": turn_index,
        "mode": "replay-expression",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "elapsed_ms": round((time.monotonic() - started) * 1000),
        "error": error_text,
        "conversation_context": conv_ctx,
        "cognition_input": {
            "mode": "replayed_packet",
            "source_results_file": replay_source_label,
            "source_sample_index": source_sample.get("sample_index"),
        },
        "raw_semantic_packet": redact_secrets(parsed_packet),
        "expression_input": redact_secrets(expr_first_input),
        "expression_first_raw_reply": first_raw_reply,
        "expression_final_reply": rendered_final_reply or first_raw_reply,
        "gemma_perf": gemma_perf,
        "auto_diagnostics": diag,
        "final_diagnostics": final_diag,
    }


async def run_replay_expression(
    replay_path: Path,
    *,
    scenario_ids: list[str] | None = None,
    samples_per_scenario: int = 1,
    gemma_endpoint: str | None = None,
    profile_source: str | None = None,
    min_p_override: tuple[bool, float | None] = (False, None),
    repeat_penalty_override: tuple[bool, float | None] = (False, None),
    disable_stray_repair: bool = False,
) -> dict[str, Any]:
    """从已保存 results.json 读取真实语义包，绕过 DeepSeek，直接对本地表达模型做严格同输入 A/B 回放。"""
    from Backend.chat_modules import semantic_reply_renderer as renderer

    source_payload = json.loads(replay_path.read_text(encoding="utf-8"))
    source_samples = list(source_payload.get("samples") or [])
    if scenario_ids:
        allowed = set(scenario_ids)
        source_samples = [s for s in source_samples if s.get("scenario_id") in allowed]
    if not source_samples:
        raise ValueError(f"回放文件 {replay_path} 中未匹配到任何有效样本。")

    effective_profile_source = profile_source or str(source_payload.get("profile_source") or "fixture")
    real_profiles = load_real_character_profiles() if effective_profile_source == "real" else None

    records: list[dict[str, Any]] = []
    repeats = max(1, samples_per_scenario)
    for replay_run_idx in range(1, repeats + 1):
        prior_by_track: dict[tuple[str, str, int], list[str]] = {}
        for src in source_samples:
            src_sample_idx = int(src.get("sample_index") or 1)
            track_key = (str(src.get("scenario_id") or ""), str(src.get("character_name") or ""), src_sample_idx)
            prior_replies = prior_by_track.setdefault(track_key, [])
            effective_sample_idx = replay_run_idx if repeats > 1 else src_sample_idx
            record = await _run_single_replay_turn(
                src,
                sample_index=effective_sample_idx,
                prior_replies=list(prior_replies),
                gemma_endpoint=gemma_endpoint,
                profile_source=effective_profile_source,
                real_profiles=real_profiles,
                min_p_override=min_p_override,
                repeat_penalty_override=repeat_penalty_override,
                disable_stray_repair=disable_stray_repair,
                replay_source_label=str(replay_path),
            )
            records.append(record)
            prior_replies.append(record["expression_first_raw_reply"])

    passed_count = sum(1 for rec in records if rec["auto_diagnostics"]["passed"])
    effective_min_p = min_p_override[1] if min_p_override[0] else renderer.DEFAULT_MIN_P
    effective_repeat = repeat_penalty_override[1] if repeat_penalty_override[0] else renderer.DEFAULT_REPEAT_PENALTY
    return {
        "mode": "replay-expression",
        "profile_source": effective_profile_source,
        "replay_source": str(replay_path),
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "gemma_endpoint": gemma_endpoint or renderer.ENDPOINT,
        "gemma_sampling": {
            "min_p": effective_min_p,
            "repeat_penalty": effective_repeat,
            "disable_stray_repair": disable_stray_repair,
        },
        "samples_per_scenario": repeats,
        "scenario_count": len({r["scenario_id"] for r in records}),
        "summary": {
            "total_samples": len(records),
            "passed_samples": passed_count,
            "failed_samples": len(records) - passed_count,
            "s08_cross_character_divergence": (source_payload.get("summary") or {}).get("s08_cross_character_divergence"),
            **(
                {"gemma_perf_avg": _summarize_gemma_perf(records)}
                if _summarize_gemma_perf(records) else {}
            ),
        },
        "samples": records,
    }


# ---------------------------------------------------------------------------
# 6. 报告落盘（完整 6 字段 JSON + 人类可读 Markdown 审计报告）
# ---------------------------------------------------------------------------

def render_markdown_report(report: dict[str, Any]) -> str:
    """生成包含完整汇总表与每条采样详情（含首次原始与最终交付双视图）的 Markdown 报告。"""
    summary = report.get("summary") or {}
    samples = report.get("samples") or []
    review_samples = sum(1 for s in samples if (s.get("auto_diagnostics") or {}).get("needs_review"))
    final_passed = sum(
        1 for s in samples
        if ((s.get("final_diagnostics") or s.get("auto_diagnostics") or {}).get("passed"))
    )
    perf_avg = _summarize_gemma_perf(samples) or (
        summary.get("gemma_perf_avg") if isinstance(summary.get("gemma_perf_avg"), dict) else None
    )
    perf_header_lines: list[str] = []
    if perf_avg and (
        perf_avg.get("avg_prompt_per_second") is not None
        or perf_avg.get("avg_predicted_per_second") is not None
    ):
        p_tps = (
            f"{perf_avg['avg_prompt_per_second']} tok/s"
            if perf_avg.get("avg_prompt_per_second") is not None else "n/a"
        )
        g_tps = (
            f"{perf_avg['avg_predicted_per_second']} tok/s"
            if perf_avg.get("avg_predicted_per_second") is not None else "n/a"
        )
        tok_note = ""
        if perf_avg.get("avg_prompt_tokens") is not None or perf_avg.get("avg_completion_tokens") is not None:
            tok_note = (
                f"（均值 prompt=`{perf_avg.get('avg_prompt_tokens')}` tok, "
                f"completion=`{perf_avg.get('avg_completion_tokens')}` tok）"
            )
        perf_header_lines.append(
            f"- **表达层推理速度均值**: prompt=`{p_tps}` | generation=`{g_tps}`{tok_note}"
        )
    lines: list[str] = [
        "# PonyChat 角色人格与认知真实性 A/B 验收报告",
        "",
        f"- **运行模式**: `{report.get('mode')}`",
        f"- **档案来源**: `{report.get('profile_source', 'fixture')}`",
        *(
            [f"- **语义包回放源**: `{report.get('replay_source')}`"]
            if report.get("replay_source") else []
        ),
        *(
            [f"- **表达层采样与修复配置**: `{json.dumps(report.get('gemma_sampling'), ensure_ascii=False)}`"]
            if report.get("gemma_sampling") else []
        ),
        *perf_header_lines,
        f"- **生成时间 (UTC)**: `{report.get('generated_at')}`",
        f"- **首次原始硬门禁**: `{summary.get('passed_samples', 0)}/{summary.get('total_samples', 0)}` 通过（硬失败 `{summary.get('failed_samples', 0)}` / 需人工复核 `{review_samples}`）",
        f"- **最终交付硬门禁**: `{final_passed}/{summary.get('total_samples', 0)}` 通过",
        "",
        "> 声明：本报告完整保留全部采样样本（含首次原始回复与后处理后最终交付文本），客观工程问题判 `FAIL`，主观风格/边界项标 `REVIEW` 交人工复核。",
        "",
        "## 1. 样本总览表",
        "",
        "| 场景 ID | 角色 | 采样# | 轮次# | 首次门禁 | 最终门禁 | 后处理改写 | 硬失败 | 复核 | 告警 | 问题代码 |",
        "| --- | --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | --- |",
    ]
    for sample in samples:
        diag = sample.get("auto_diagnostics") or {}
        final_diag = sample.get("final_diagnostics") or diag
        counts = diag.get("severity_counts") or {}
        codes = ", ".join(item["code"] for item in diag.get("issues", [])) or "-"
        status = "PASS" if diag.get("passed") else "FAIL"
        final_status = "PASS" if final_diag.get("passed") else "FAIL"
        first_txt = str(sample.get("expression_first_raw_reply") or "").strip()
        final_txt = str(sample.get("expression_final_reply") or first_txt).strip()
        repaired = "YES" if (final_txt and final_txt != first_txt) else "no"
        lines.append(
            f"| `{sample.get('scenario_id')}` | {sample.get('character_name')} | "
            f"{sample.get('sample_index')} | {sample.get('turn_index')} | "
            f"**{status}** | **{final_status}** | {repaired} | "
            f"{counts.get('fail', 0)} | {counts.get('review', 0)} | {counts.get('warn', 0)} | {codes} |"
        )

    s08_div = summary.get("s08_cross_character_divergence")
    if s08_div:
        lines.extend([
            "",
            "## 2. S08 跨角色认知分化检查",
            "",
            "```json",
            json.dumps(redact_secrets(s08_div), ensure_ascii=False, indent=2),
            "```",
        ])

    lines.extend(["", "## 3. 全量采样 6 字段逐条明细", ""])
    for idx, sample in enumerate(samples, 1):
        first_txt = str(sample.get("expression_first_raw_reply") or "")
        final_txt = str(sample.get("expression_final_reply") or first_txt)
        final_changed = final_txt.strip() != first_txt.strip()
        perf = sample.get("gemma_perf") if isinstance(sample.get("gemma_perf"), dict) else None
        perf_suffix = ""
        if perf and (
            perf.get("prompt_per_second") is not None
            or perf.get("predicted_per_second") is not None
        ):
            perf_suffix = (
                f" | **prompt**: `{perf.get('prompt_per_second')} tok/s` "
                f"| **gen**: `{perf.get('predicted_per_second')} tok/s`"
            )
        lines.extend([
            f"### 样本 #{idx} — `{sample.get('scenario_id')}` / {sample.get('character_name')} (sample={sample.get('sample_index')}, turn={sample.get('turn_index')})",
            "",
            f"- **耗时**: `{sample.get('elapsed_ms')} ms` | **后处理是否改动**: `{'yes' if final_changed else 'no'}`{perf_suffix}",
            "- **表达层首次原始回复 (`expression_first_raw_reply`)**:",
            "",
            "```text",
            first_txt,
            "```",
            "",
            "- **最终交付回复 (`expression_final_reply`)**:",
            "",
            "```text",
            final_txt,
            "```",
            "",
            "- **首次原始自动诊断 (`auto_diagnostics`)**:",
            "```json",
            json.dumps(redact_secrets(sample.get("auto_diagnostics")), ensure_ascii=False, indent=2),
            "```",
            "",
        ])
        if sample.get("final_diagnostics") and final_changed:
            lines.extend([
                "- **最终交付自动诊断 (`final_diagnostics`)**:",
                "```json",
                json.dumps(redact_secrets(sample.get("final_diagnostics")), ensure_ascii=False, indent=2),
                "```",
                "",
            ])
        lines.extend([
            "- **原始对话上下文 (`conversation_context`)**:",
            "```json",
            json.dumps(redact_secrets(sample.get("conversation_context")), ensure_ascii=False, indent=2),
            "```",
            "",
            "- **原始语义包 (`raw_semantic_packet`)**:",
            "```json",
            json.dumps(redact_secrets(sample.get("raw_semantic_packet")), ensure_ascii=False, indent=2),
            "```",
            "",
            "<details><summary>展开认知层输入 (`cognition_input`) 与表达层输入 (`expression_input`)</summary>",
            "",
            "```json",
            json.dumps(
                {
                    "cognition_input": redact_secrets(sample.get("cognition_input")),
                    "expression_input": redact_secrets(sample.get("expression_input")),
                },
                ensure_ascii=False,
                indent=2,
            ),
            "```",
            "",
            "</details>",
            "",
        ])

    return "\n".join(lines) + "\n"


def save_report(report: dict[str, Any], output_dir: Path) -> tuple[Path, Path]:
    """将完整 JSON 与 Markdown 报告以 UTF-8 写入指定目录。"""
    output_dir.mkdir(parents=True, exist_ok=True)
    safe_report = redact_secrets(report)
    json_path = output_dir / "results.json"
    md_path = output_dir / "report.md"
    json_path.write_text(json.dumps(safe_report, ensure_ascii=False, indent=2), encoding="utf-8")
    md_path.write_text(render_markdown_report(safe_report), encoding="utf-8")
    return json_path, md_path


def _default_output_dir() -> Path:
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    return DEFAULT_OUTPUT_ROOT / f"personality-ab-{stamp}"


def build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="PonyChat 角色人格与认知真实性 10 场景 A/B 验收脚手架"
    )
    parser.add_argument(
        "--mode",
        choices=("offline-check", "live-sample", "replay-expression"),
        default="offline-check",
        help="offline-check 离线校验；live-sample 双模型隔离采样；replay-expression 回放已有语义包直测表达模型。",
    )
    parser.add_argument(
        "--samples",
        type=int,
        default=1,
        help="live-sample/replay-expression 模式下每个场景的采样次数（默认 1，保留全部样本）。",
    )
    parser.add_argument(
        "--scenarios",
        type=str,
        default="",
        help="可选逗号分隔的场景 ID 过滤列表（默认执行全部 10 核心场景 + S01b）。",
    )
    parser.add_argument(
        "--output-dir",
        type=str,
        default="",
        help="报告落盘目录，默认 p:\\PonyChat\\var\\test_results\\personality-ab-<timestamp>。",
    )
    parser.add_argument(
        "--model-id",
        type=str,
        default="",
        help="live-sample 模式下指定认知层模型 ID（默认读取 model_config.json 的 active_model）。",
    )
    parser.add_argument(
        "--gemma-endpoint",
        type=str,
        default="",
        help="可选覆盖本地 Gemma 表达层 endpoint 地址。",
    )
    parser.add_argument(
        "--web-search-mode",
        choices=("mock", "live"),
        default="mock",
        help="S01b 查资料场景的搜索工具模式：mock（默认隔离稳定结果）或 live（本地 SearXNG）。",
    )
    parser.add_argument(
        "--profile-source",
        choices=("fixture", "real"),
        default="",
        help="角色档案来源：fixture（内置测试夹具，默认）或 real（只读加载生产官方角色档案与 cognitive_meta）。",
    )
    parser.add_argument(
        "--min-p",
        type=str,
        default="",
        help="可选覆盖 Gemma 请求的 min_p 参数（传 float 如 0.05，或传 none 省略 min_p）。",
    )
    parser.add_argument(
        "--repeat-penalty",
        type=str,
        default="",
        help="可选覆盖 Gemma 请求的 repeat_penalty 参数（传 float 如 1.08，或传 none 省略 repeat_penalty）。",
    )
    parser.add_argument(
        "--disable-stray-repair",
        action="store_true",
        help="禁用表达层串语局部修复与重渲染（用于纯净度 A/B 消融实验）。",
    )
    parser.add_argument(
        "--replay-packets-from",
        type=str,
        default="",
        help="指定已保存的 results.json 路径，绕过 DeepSeek 直接回放其中的 raw_semantic_packet 评测本地表达模型。",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_arg_parser()
    args = parser.parse_args(argv)
    output_dir = Path(args.output_dir) if args.output_dir else _default_output_dir()
    min_p_override = _parse_optional_float(args.min_p)
    repeat_penalty_override = _parse_optional_float(args.repeat_penalty)
    scenario_filter = [item.strip() for item in args.scenarios.split(",") if item.strip()] or None

    effective_mode = "replay-expression" if args.replay_packets_from else args.mode
    if effective_mode == "offline-check":
        report = run_offline_check()
    elif effective_mode == "replay-expression":
        if not args.replay_packets_from:
            parser.error("--mode replay-expression 需要同时提供 --replay-packets-from <results.json>")
        report = asyncio.run(
            run_replay_expression(
                Path(args.replay_packets_from),
                scenario_ids=scenario_filter,
                samples_per_scenario=max(1, args.samples),
                gemma_endpoint=args.gemma_endpoint or None,
                profile_source=args.profile_source or None,
                min_p_override=min_p_override,
                repeat_penalty_override=repeat_penalty_override,
                disable_stray_repair=bool(args.disable_stray_repair),
            )
        )
    else:
        report = asyncio.run(
            run_live_samples(
                scenario_ids=scenario_filter,
                samples_per_scenario=max(1, args.samples),
                model_id=args.model_id or None,
                gemma_endpoint=args.gemma_endpoint or None,
                web_search_mode=args.web_search_mode,
                profile_source=args.profile_source or "fixture",
                min_p_override=min_p_override,
                repeat_penalty_override=repeat_penalty_override,
                disable_stray_repair=bool(args.disable_stray_repair),
            )
        )

    json_path, md_path = save_report(report, output_dir)
    summary = report["summary"]
    print(
        f"[personality-ab] mode={report['mode']} total={summary['total_samples']} "
        f"passed={summary['passed_samples']} failed={summary['failed_samples']}"
    )
    print(f"[personality-ab] JSON: {json_path}")
    print(f"[personality-ab] Markdown: {md_path}")
    return 0 if summary["failed_samples"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
