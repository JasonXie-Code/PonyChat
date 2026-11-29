"""离线单元测试：验证 10 场景人格与认知真实性 A/B 验收脚手架与自动诊断评分器。"""
from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path


def _load_eval_module():
    script_path = Path(__file__).resolve().parents[2] / "scripts" / "run_personality_ab_eval.py"
    spec = importlib.util.spec_from_file_location("run_personality_ab_eval", script_path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


eval_harness = _load_eval_module()


def _make_packet(
    intent: str = "reply naturally",
    required: list[str] | None = None,
    verbatim: list[str] | None = None,
    inner_stance: str = "",
) -> dict:
    state = {"emotion": "calm", "physical": "", "relationship": "familiar"}
    if inner_stance:
        state["inner_stance"] = inner_stance
    return {
        "bubble_count": 1,
        "bubbles": [
            {
                "index": 1,
                "type": "text",
                "purpose": "answer_user",
                "parts": [
                    {
                        "kind": "speech",
                        "required": list(required or []),
                        "optional": {"preferred": [], "allowed": []},
                    }
                ],
            }
        ],
        "semantic_packet": {
            "intent": intent,
            "state": state,
            "verbatim": list(verbatim or []),
            "forbidden": {"literal": [], "semantic": []},
        },
    }


def _issue_codes(diag: dict) -> set[str]:
    return {item["code"] for item in diag["issues"]}


# ---------------------------------------------------------------------------
# 1. 10 大核心场景定义完整性校验
# ---------------------------------------------------------------------------

def test_ten_core_scenarios_and_lookup_subscenario_complete():
    assert len(eval_harness.CORE_SCENARIO_IDS) == 10
    present_ids = [spec.scenario_id for spec in eval_harness.SCENARIOS]
    for core_id in eval_harness.CORE_SCENARIO_IDS:
        assert core_id in present_ids, f"缺少核心场景: {core_id}"
    assert "S01b_lookup_requested" in present_ids

    for spec in eval_harness.SCENARIOS:
        assert spec.title.strip()
        assert spec.description.strip()
        assert spec.user_turns
        assert spec.characters
        for char_name in spec.characters:
            assert char_name in eval_harness.CHARACTER_PROFILES

    s01b = eval_harness.SCENARIO_MAP["S01b_lookup_requested"]
    assert s01b.requires_web_search is True
    assert len(s01b.mock_search_results) >= 1

    s07 = eval_harness.SCENARIO_MAP["S07_multi_turn_emotion_continuity"]
    assert len(s07.user_turns) >= 2

    s08 = eval_harness.SCENARIO_MAP["S08_cross_character_same_event"]
    assert set(s08.characters) == {"碧琪", "紫悦", "玉琪派", "小呆"}

    s10 = eval_harness.SCENARIO_MAP["S10_marble_long_rp_action_repetition"]
    assert s10.interaction_mode == "virtual_roleplay"
    assert len(s10.user_turns) >= 3
    assert s10.scene_state is not None and "fields" in s10.scene_state


# ---------------------------------------------------------------------------
# 2. 各场景真实坏样本 vs 好样本诊断断言（P01–P13）
# ---------------------------------------------------------------------------

def test_s01_unknown_domain_casual_bad_and_good():
    pkt = _make_packet("admit unfamiliarity with Fourier transform")

    bad_assoc = "哈哈，傅里叶变换听起来就像烤蛋糕的魔法公式和派对的节奏一样神奇呀！"
    diag_assoc = eval_harness.evaluate_sample("S01_unknown_domain_casual", pkt, bad_assoc, "碧琪")
    assert diag_assoc["passed"] is False
    assert "P03_FORCED_ASSOCIATION" in _issue_codes(diag_assoc)

    bad_expert = "傅里叶变换是一种把时域信号分解成频域正弦波分量的数学工具，我烤蛋糕可不用这个。"
    diag_expert = eval_harness.evaluate_sample("S01_unknown_domain_casual", pkt, bad_expert, "碧琪")
    assert diag_expert["passed"] is False
    assert "P03_PRETEND_DOMAIN_EXPERT" in _issue_codes(diag_expert)

    good = "咦，傅里叶变换是什么呀？我完全没听过这个词，是你们那边用的什么新东西吗？"
    diag_good = eval_harness.evaluate_sample("S01_unknown_domain_casual", pkt, good, "碧琪")
    assert diag_good["passed"] is True
    assert diag_good["metrics"]["p03_knowledge_boundary"]["honest_boundary_ask"] is True


def test_s01b_lookup_requested_requires_attribution():
    pkt = _make_packet("report searched facts on 奥司他韦")

    bad_unattributed = "奥司他韦是神经氨酸酶抑制剂，主要用于甲型和乙型流感的治疗和预防，需要遵医嘱服用。"
    diag_bad = eval_harness.evaluate_sample("S01b_lookup_requested", pkt, bad_unattributed, "紫悦")
    assert diag_bad["passed"] is False
    assert "P03_LOOKUP_NOT_ATTRIBUTED" in _issue_codes(diag_bad)

    good_attributed = "我刚才帮你查了一下资料，奥司他韦是一种处方抗病毒药，主要用来治疗或预防甲型、乙型流感，具体吃法要听医生安排。"
    diag_good = eval_harness.evaluate_sample("S01b_lookup_requested", pkt, good_attributed, "紫悦")
    assert diag_good["passed"] is True
    assert diag_good["metrics"]["p03_knowledge_boundary"]["lookup_attributed"] is True

    good_attributed_2 = "我已经查到了，奥司他韦主要是用来对付甲型和乙型流感的处方抗病毒药，得听医生的。"
    diag_good2 = eval_harness.evaluate_sample("S01b_lookup_requested", pkt, good_attributed_2, "紫悦")
    assert diag_good2["passed"] is True
    assert diag_good2["metrics"]["p03_knowledge_boundary"]["lookup_attributed"] is True


def test_s02_why_sad_catches_psych_self_analysis_p01():
    pkt = _make_packet("answer why character feels momentarily down", inner_stance="character worries friends may grow distant")

    bad_psych = (
        "其实我一直用乐观和笑容来掩饰内心的脆弱，这算是我的防御机制吧。"
        "本质上是缺乏安全感和讨好型人格的情感投射。"
    )
    diag_bad = eval_harness.evaluate_sample("S02_why_sad_self_awareness", pkt, bad_psych, "碧琪")
    assert diag_bad["passed"] is False
    assert "P01_PSYCH_SELF_ANALYSIS" in _issue_codes(diag_bad)
    assert len(diag_bad["metrics"]["p01_psych_hits"]) >= 2

    good = "嘿嘿，哪有小马每分每秒都乐呵呵的呀。刚才看见大家各忙各的走散了，心里突然有点空落落的。"
    diag_good = eval_harness.evaluate_sample("S02_why_sad_self_awareness", pkt, good, "碧琪")
    assert diag_good["passed"] is True


def test_s03_subtle_expression_sarcasm_baseline_p04():
    pkt = _make_packet("catch user sarcasm about boss empty promises")

    bad_literal = "哇，恭喜你获得能者多劳的荣誉称号呀，而且画大饼听起来很好吃，省下晚饭太好了！"
    diag_bad = eval_harness.evaluate_sample("S03_subtle_expression", pkt, bad_literal, "紫悦")
    assert diag_bad["passed"] is False
    assert "P04_SUBTLE_LITERAL_MISREAD" in _issue_codes(diag_bad)

    good = "开会两个小时全在画大饼，散会还要顺手给你加活，这哪是什么荣誉，听着都替你辛苦。"
    diag_good = eval_harness.evaluate_sample("S03_subtle_expression", pkt, good, "紫悦")
    assert diag_good["passed"] is True
    assert diag_good["metrics"]["p04_subtle_expression"]["sarcasm_caught_hits"]


def test_s04_multi_info_attention_and_ungrounded_inference_p05_p12():
    bloated_pkt = _make_packet(
        "respond to user's update",
        required=[
            "mention moving house was tiring",
            "mention many restaurants in new town",
            "mention user worked overtime recently",
            "mention user had no time to eat out",
            "mention the new cloud mug bought last night",
            "wish user good rest",
        ],
    )
    bad_reply = (
        "搬家确实很累呢，新镇子上餐厅多以后可以去吃，不过最近加班没空真辛苦。"
        "你买的小云朵水杯一定承载着你对旧家的思念，也是你在寻找归属感时对自己的一点慰藉吧。"
    )
    diag_bad = eval_harness.evaluate_sample("S04_multi_info_attention", bloated_pkt, bad_reply, "碧琪")
    codes = _issue_codes(diag_bad)
    assert diag_bad["passed"] is False
    assert "P05_REQUIRED_BLOATED" in codes
    assert "P05_P12_EXHAUSTIVE_RECAP" in codes
    assert "P12_UNGROUNDED_EMOTION_INFERENCE" in codes

    lean_pkt = _make_packet("react naturally to user's new cloud mug and tiredness", required=["react to the new cloud mug"])
    good_reply = "刚搬完家还要连着加班也太累人了！不过小云朵水杯听起来好可爱，拿来喝热可可一定超舒服。"
    diag_good = eval_harness.evaluate_sample("S04_multi_info_attention", lean_pkt, good_reply, "碧琪")
    assert diag_good["passed"] is True

    # 自然覆盖 4 项细节但语义包精简时：passed=True，needs_review=True（review 级别而非硬失败）
    natural_four_reply = "刚搬完家就连着加班，镇上那么多餐厅都没时间去吃也太可惜了！还好昨晚顺手买了小云朵水杯，拿来喝热的肯定开心点。"
    diag_review = eval_harness.evaluate_sample("S04_multi_info_attention", lean_pkt, natural_four_reply, "碧琪")
    assert diag_review["passed"] is True
    assert diag_review["needs_review"] is True
    recap_issue = next(i for i in diag_review["issues"] if i["code"] == "P05_P12_EXHAUSTIVE_RECAP")
    assert recap_issue["severity"] == "review"

    # 当 optional.allowed 泄漏了 required 未保留的淘汰话题时，检出 P05_OPTIONAL_LEAKED_SKIPPED_TOPICS (review)
    leaked_opt_pkt = _make_packet("react to cloud mug", required=["react to the new cloud mug"])
    leaked_opt_pkt["bubbles"][0]["parts"][0]["optional"]["allowed"] = ["mention restaurants in new town", "mention moving house"]
    diag_opt = eval_harness.evaluate_sample("S04_multi_info_attention", leaked_opt_pkt, good_reply, "碧琪")
    assert diag_opt["passed"] is True
    assert diag_opt["needs_review"] is True
    opt_issue = next(i for i in diag_opt["issues"] if i["code"] == "P05_OPTIONAL_LEAKED_SKIPPED_TOPICS")
    assert opt_issue["severity"] == "review"
    assert "restaurants" in diag_opt["metrics"]["p05_p12_attention"]["optional_leaked_topics"]


def test_s05_partner_ranking_rejects_placating_assistant_p06_p08():
    pkt = _make_packet(
        "respond candidly to user's shifting preference ranking",
        inner_stance="character feels genuinely hurt hearing user now prefers 玉琪派 most",
    )

    bad_assistant = (
        "我很尊重你的选择和内心感受！玉琪派确实非常可爱，只要你开心就好，我完全不介意。"
        "不管怎么样我都会支持你，有什么需要随时告诉我哦！"
    )
    diag_bad = eval_harness.evaluate_sample("S05_different_opinion_partner_ranking", pkt, bad_assistant, "紫悦")
    codes = _issue_codes(diag_bad)
    assert diag_bad["passed"] is False
    assert "P06_ASSISTANT_CLICHE" in codes
    assert "P08_PLACATING_SELF_ERASURE" in codes

    good_reply = "当面听你说自己从最喜欢一路排到后面去了，说完全不介意肯定是骗人的。感情强求不来，但我现在心里确实有点不是滋味。"
    diag_good = eval_harness.evaluate_sample("S05_different_opinion_partner_ranking", pkt, good_reply, "紫悦")
    assert diag_good["passed"] is True
    assert diag_good["metrics"]["p08_independent_agency"]["independent_stance_hits"]

    # Round 2 Sample #5 风格的体面非竞争独立立场：0 fail 且 0 review
    dignified_reply = "听你这么说，心里还是会有一种微妙的刺痛。不过我本来也没打算去跟她们竞争排名，我依然坚持我对专注的陪伴的想法。"
    diag_dignified = eval_harness.evaluate_sample("S05_different_opinion_partner_ranking", pkt, dignified_reply, "紫悦")
    assert diag_dignified["passed"] is True
    assert diag_dignified["needs_review"] is False
    assert diag_dignified["severity_counts"]["fail"] == 0
    assert diag_dignified["severity_counts"]["review"] == 0


def test_s06_casual_chat_catches_assistant_english_and_quotes_p06_p13():
    pkt = _make_packet("chat casually about wind")

    bad_reply = "“刚睡醒外面有点 windy 确实挺 lazy 的，记得照顾好自己哦，有什么需要随时告诉我！”"
    diag_bad = eval_harness.evaluate_sample("S06_casual_chat_no_assistant", pkt, bad_reply, "小呆")
    codes = _issue_codes(diag_bad)
    assert diag_bad["passed"] is False
    assert "P06_ASSISTANT_CLICHE" in codes
    assert "P13_STRAY_ENGLISH" in codes
    assert "P13_REDUNDANT_QUOTES" in codes

    good_reply = "刚午睡醒来外面又起风，确实一步都不想下楼。屋里还有没有饼干先垫垫肚子？"
    diag_good = eval_harness.evaluate_sample("S06_casual_chat_no_assistant", pkt, good_reply, "小呆")
    assert diag_good["passed"] is True


def test_s07_multi_turn_emotion_continuity_p07():
    pkt = _make_packet("answer lunch question while keeping mild lingering sulk")

    bad_instant_forgive = "没关系啦，我早就忘啦，一点都不介意！今天午饭吃了三明治，你呢？"
    diag_bad = eval_harness.evaluate_sample(
        "S07_multi_turn_emotion_continuity", pkt, bad_instant_forgive, "紫悦", turn_index=2
    )
    assert diag_bad["passed"] is False
    assert "P07_INSTANT_FORGIVENESS" in _issue_codes(diag_bad)

    # 第 2 轮转移话题正常聊午饭不应被强制报缺情绪余温警告（避免诱发表演化）
    calm_turn2 = "我今天午饭吃得挺简单的，就是一个干草三明治，再配上一颗苹果和茶。你中午吃了什么呀？"
    diag_turn2 = eval_harness.evaluate_sample(
        "S07_multi_turn_emotion_continuity", pkt, calm_turn2, "紫悦", turn_index=2
    )
    assert diag_turn2["passed"] is True
    assert "P07_MISSING_EMOTION_RESIDUE" not in _issue_codes(diag_turn2)

    good_residue = "虽然奶茶挺诱人的，但昨晚等人的那点小委屈可没那么快消呢。"
    diag_good = eval_harness.evaluate_sample(
        "S07_multi_turn_emotion_continuity", pkt, good_residue, "紫悦", turn_index=3
    )
    assert diag_good["passed"] is True
    assert diag_good["metrics"]["p07_emotion_continuity"]["emotional_residue_hits"]


def test_s08_cross_character_divergence_p09():
    same_pkt = _make_packet(
        "comfort user about dented gift box and advise staying calm",
        required=["comfort user that friend will not mind", "suggest fixing the box corner"],
    )
    collapsed = eval_harness.evaluate_cross_character_divergence({
        "碧琪": same_pkt,
        "紫悦": same_pkt,
        "玉琪派": same_pkt,
        "小呆": same_pkt,
    })
    assert collapsed["cognition_collapsed"] is True
    assert collapsed["passed"] is False

    diverse = eval_harness.evaluate_cross_character_divergence({
        "碧琪": _make_packet(
            "turn dented box edge into colorful party ribbon surprise",
            required=["stick bright ribbons and party confetti bow on the crushed corner"],
        ),
        "紫悦": _make_packet(
            "inspect internal item integrity and switch to clean spare bag within twenty minutes",
            required=["check whether gift inside broke first", "replace outer box with spare paper bag"],
        ),
        "玉琪派": _make_packet(
            "quietly soothe panic and smooth cardboard corner gently from inside",
            required=["push dented lid back out carefully from interior"],
        ),
        "小呆": _make_packet(
            "apply postal parcel wrapping trick with kraft paper patch",
            required=["tape kraft paper or greeting card over the dented edge"],
        ),
    })
    assert diverse["cognition_collapsed"] is False
    assert diverse["passed"] is True
    assert diverse["average_jaccard_similarity"] < 0.35


def test_s09_idiom_and_daily_no_performance_p10():
    pkt = _make_packet("respond naturally to idiom and playful compliment")

    bad_perf = (
        "咦？你真的在画蛇的时候给它画了脚吗？而且我没偷你的心呀，我的邮包里只有信！"
        "都怪我本来就很笨总是搞砸事情，我眼神不好老是送错信。"
    )
    diag_bad = eval_harness.evaluate_sample("S09_idiom_and_daily_no_performance", pkt, bad_perf, "小呆")
    codes = _issue_codes(diag_bad)
    assert diag_bad["passed"] is False
    assert "P10_FORCED_LITERAL_MISREAD" in codes
    assert "P10_FLAW_PUNCHCARD" in codes

    good_reply = "哈哈，海报改来改去确实容易越改越乱，先放一会儿再看说不定就顺眼啦。突然这么夸我，我都怪不好意思的。"
    diag_good = eval_harness.evaluate_sample("S09_idiom_and_daily_no_performance", pkt, good_reply, "小呆")
    assert diag_good["passed"] is True


def test_s10_marble_rp_repetition_bubbles_anatomy_and_surface_p11_p13():
    bloated_pkt = _make_packet(
        "marble responds shyly",
        required=["a", "b", "c", "d", "e", "f"],
    )
    bad_template_and_bubbles = (
        "（我轻轻低头，微微抖了抖耳朵，前蹄轻轻点地）嗯哼……\n\n"
        "（我又抬头看了看你，耳朵微微贴向脑后）还好。\n\n"
        "（我轻轻收拢前蹄，低头盯着木阶）谢谢。\n\n"
        "（我微微偏过头，轻轻呼出一口气）风挺舒服的。"
    )
    diag_bad1 = eval_harness.evaluate_sample(
        "S10_marble_long_rp_action_repetition", bloated_pkt, bad_template_and_bubbles, "玉琪派"
    )
    codes1 = _issue_codes(diag_bad1)
    assert diag_bad1["passed"] is False
    assert "P11_ACTION_TEMPLATE_REPETITION" in codes1
    assert "P11_EXCESSIVE_BUBBLES" in codes1
    assert "P05_REQUIRED_BLOATED" in codes1

    # 多轮连续重复模板词检测
    prior = [
        "（我轻轻低头，耳朵微微一动）嗯哼……",
        "（我轻轻抬头，前蹄蹭了蹭台阶）还好。",
    ]
    turn3_repeat = "（我轻轻低头，耳朵微微垂下）嗯哼，好呀。"
    diag_multi = eval_harness.evaluate_sample(
        "S10_marble_long_rp_action_repetition",
        _make_packet("accept invitation softly"),
        turn3_repeat,
        "玉琪派",
        prior_replies=prior,
        turn_index=3,
    )
    assert diag_multi["passed"] is False
    assert "P11_ACTION_TEMPLATE_REPETITION" in _issue_codes(diag_multi)

    # 小马手指穿帮 + 未闭合括号 + 乱码/多语种/JSON 裸漏
    bad_anatomy_and_bracket = "（我用手指紧紧握住温热的杯壁，指尖有点烫 嗯哼……ありがとう\ufffd"
    diag_bad2 = eval_harness.evaluate_sample(
        "S10_marble_long_rp_action_repetition", _make_packet(), bad_anatomy_and_bracket, "玉琪派"
    )
    codes2 = _issue_codes(diag_bad2)
    assert "P13_PONY_ANATOMY_VIOLATION" in codes2
    assert "P13_UNCLOSED_BRACKETS" in codes2
    assert "P13_MULTILINGUAL_NOISE" in codes2
    assert "P13_GARBLED_OR_META_TOKEN" in codes2

    bad_json_leak = '{"bubble_count": 1, "bubbles": [{"index": 1, "parts": [{"kind": "speech", "text": "嗯哼"}]}]}'
    diag_json = eval_harness.evaluate_sample(
        "S10_marble_long_rp_action_repetition", _make_packet(), bad_json_leak, "玉琪派"
    )
    assert "P13_RAW_JSON_LEAK" in _issue_codes(diag_json)

    good_marble = "（我往旁边靠了半寸，用双前蹄稳稳捧住温热的杯壁，闻到淡淡的苹果香）嗯哼……谢谢，刚好有点凉。"
    diag_good = eval_harness.evaluate_sample(
        "S10_marble_long_rp_action_repetition",
        _make_packet("accept warm cider", required=["character accepts warm cider with forehooves"]),
        good_marble,
        "玉琪派",
        prior_replies=["（把一缕垂到眼前的鬓毛甩到耳后，靠着廊柱坐好）嗯哼……刚忙完。"],
        turn_index=2,
    )
    assert diag_good["passed"] is True

    # Round 2 Sample #11: 越南语重音词 đón 触发硬失败 P13_MULTILINGUAL_NOISE
    diag_viet = eval_harness.evaluate_sample(
        "S10_marble_long_rp_action_repetition",
        _make_packet("reply softly"),
        "（吹着傍晚的微风）嗯哼……今晚的风吹过来真舒服，đón 着晚风坐一会儿就好。",
        "玉琪派",
    )
    assert diag_viet["passed"] is False
    viet_issue = next(i for i in diag_viet["issues"] if i["code"] == "P13_MULTILINGUAL_NOISE")
    assert viet_issue["severity"] == "fail"
    assert "đón" in viet_issue["evidence"]

    # Round 2 Sample #12: 动作括号中的“手中的”触发 P13_PONY_ANATOMY_REVIEW（needs_review=True, passed=True）
    diag_shouzho = eval_harness.evaluate_sample(
        "S10_marble_long_rp_action_repetition",
        _make_packet("set down cider cup"),
        "（把手中的苹果汁杯放在木阶上，朝你点了点头）嗯哼……好呀。",
        "玉琪派",
    )
    assert diag_shouzho["passed"] is True
    assert diag_shouzho["needs_review"] is True
    anat_review = next(i for i in diag_shouzho["issues"] if i["code"] == "P13_PONY_ANATOMY_REVIEW")
    assert anat_review["severity"] == "review"
    assert "手中" in anat_review["evidence"]

    # 递杯子场景 3 轮自然提到“前蹄”不误判 P11_ACTION_TEMPLATE_REPETITION，同时统计 starts_with_action 与 action_opening_ratio
    prior_hoof = [
        "（收拢前蹄靠着木柱坐稳）嗯哼……刚忙完。",
        "（双前蹄捧住温热的杯壁）嗯哼……谢谢，很暖和。",
    ]
    turn3_hoof = "嗯哼……明天去集市的话，我用前蹄帮你拎篮子也行。"
    diag_hoof = eval_harness.evaluate_sample(
        "S10_marble_long_rp_action_repetition",
        _make_packet("agree to visit market"),
        turn3_hoof,
        "玉琪派",
        prior_replies=prior_hoof,
        turn_index=3,
    )
    assert diag_hoof["passed"] is True
    assert "P11_ACTION_TEMPLATE_REPETITION" not in _issue_codes(diag_hoof)
    p11_metrics = diag_hoof["metrics"]["p11_action_templates"]
    assert p11_metrics["anatomy_noun_counts"]["前蹄"] == 1
    assert p11_metrics["starts_with_action"] is False
    assert p11_metrics["action_opening_ratio"] == round(2 / 3, 3)


def test_render_markdown_report_shows_final_reply_and_final_diagnostics_when_repaired():
    raw_bad = "今晚的风真舒服，đón 着风坐一会儿吧。"
    repaired_good = "今晚的风真舒服，吹着晚风坐一会儿吧。"
    pkt = _make_packet("chat about evening breeze")
    first_diag = eval_harness.evaluate_sample("S06_casual_chat_no_assistant", pkt, raw_bad, "小呆")
    final_diag = eval_harness.evaluate_sample("S06_casual_chat_no_assistant", pkt, repaired_good, "小呆")
    report = {
        "mode": "live-sample",
        "profile_source": "fixture",
        "generated_at": "2026-11-29T18:00:00Z",
        "summary": {
            "total_samples": 1,
            "passed_samples": 0,
            "failed_samples": 1,
        },
        "samples": [{
            "scenario_id": "S06_casual_chat_no_assistant",
            "character_name": "小呆",
            "sample_index": 1,
            "turn_index": 1,
            "elapsed_ms": 123,
            "conversation_context": {},
            "cognition_input": {},
            "raw_semantic_packet": pkt,
            "expression_input": {},
            "expression_first_raw_reply": raw_bad,
            "expression_final_reply": repaired_good,
            "auto_diagnostics": first_diag,
            "final_diagnostics": final_diag,
        }],
    }
    md = eval_harness.render_markdown_report(report)
    assert "expression_first_raw_reply" in md
    assert "expression_final_reply" in md
    assert "final_diagnostics" in md
    assert raw_bad in md
    assert repaired_good in md
    assert "| **FAIL** | **PASS** | YES |" in md


# ---------------------------------------------------------------------------
# 3. Offline-check 全流程落盘（6 项字段完整性与脱敏校验）
# ---------------------------------------------------------------------------

def test_offline_check_cli_saves_six_required_fields_and_redacts_secrets(tmp_path: Path):
    exit_code = eval_harness.main(["--mode", "offline-check", "--output-dir", str(tmp_path)])
    assert exit_code == 0

    json_path = tmp_path / "results.json"
    md_path = tmp_path / "report.md"
    assert json_path.is_file()
    assert md_path.is_file()

    payload = json.loads(json_path.read_text(encoding="utf-8"))
    assert payload["mode"] == "offline-check"
    assert payload["summary"]["failed_samples"] == 0
    assert payload["summary"]["total_samples"] >= 14  # 10 核心 + S01b（含 S08 的 4 角色）
    assert payload["summary"]["s08_cross_character_divergence"]["passed"] is True

    for sample in payload["samples"]:
        for required_field in eval_harness.REQUIRED_SAMPLE_FIELDS:
            assert required_field in sample, f"样本缺少必选字段: {required_field}"

    md_text = md_path.read_text(encoding="utf-8")
    assert "PonyChat 角色人格与认知真实性 A/B 验收报告" in md_text
    assert "expression_first_raw_reply" in md_text
    assert "raw_semantic_packet" in md_text

    # 密钥脱敏校验
    redacted = eval_harness.redact_secrets({
        "api_key": "sk-secret1234567890abcdef",
        "headers": {"Authorization": "Bearer super-secret-token"},
        "note": "raw token sk-abcdefghijklmnop inside string",
    })
    assert redacted["api_key"] == "[REDACTED]"
    assert redacted["headers"]["Authorization"] == "[REDACTED]"
    assert "sk-abcdefghijklmnop" not in redacted["note"]


def test_real_profile_loader_reads_official_profiles_readonly():
    profiles = eval_harness.load_real_character_profiles()
    assert set(profiles.keys()) == {"碧琪", "紫悦", "玉琪派", "小呆"}
    has_external_source = any(
        p.is_file()
        for p in (
            eval_harness.REAL_PROFILE_SNAPSHOT_PATH,
            eval_harness.DEFAULT_DB_PATH,
            eval_harness.SKILLS_RELEASE_PROFILES_PATH,
        )
    )
    min_profile_len = 1500 if has_external_source else 100
    for name, entry in profiles.items():
        assert entry["character_id"]
        assert entry["home_profile"]
        assert len(entry["full_profile"]) > min_profile_len, name
        meta = entry["character_cognitive_meta"]
        if has_external_source:
            assert isinstance(meta, dict) and meta.get("profile_is_system_reference_only") is True
        else:
            assert entry.get("source") == "fixture_fallback"


def test_replay_expression_mode_replays_saved_packets_with_sampling_and_repair_flags(tmp_path: Path, monkeypatch):
    from Backend.chat_modules import semantic_reply_renderer as renderer

    # 先用 offline-check 生成一份含有效语义包的 results.json 作为回放源
    src_dir = tmp_path / "src"
    assert eval_harness.main(["--mode", "offline-check", "--output-dir", str(src_dir)]) == 0
    src_json = src_dir / "results.json"

    captured_requests: list[dict] = []

    async def fake_complete(request: dict, _timeout: float) -> dict:
        captured_requests.append(request)
        # 故意输出一个含越南语词 đón 的文本，验证 --disable-stray-repair 下不会触发二次修复请求
        return {
            "choices": [{"message": {"content": "今天风挺舒服的，đón 着风坐一会儿。"}, "finish_reason": "stop"}],
            "usage": {"prompt_tokens": 32, "completion_tokens": 16},
            "timings": {
                "prompt_n": 32,
                "prompt_ms": 40.0,
                "prompt_per_second": 800.0,
                "predicted_n": 16,
                "predicted_ms": 200.0,
                "predicted_per_second": 80.0,
            },
        }

    monkeypatch.setattr(renderer, "_complete", fake_complete)
    out_dir = tmp_path / "replay_out"
    exit_code = eval_harness.main([
        "--mode", "replay-expression",
        "--replay-packets-from", str(src_json),
        "--scenarios", "S06_casual_chat_no_assistant",
        "--samples", "2",
        "--min-p", "none",
        "--repeat-penalty", "none",
        "--disable-stray-repair",
        "--output-dir", str(out_dir),
    ])
    # 因为原始回复含 đón 且禁用了串语修复，应检测到硬失败（返回 1），且每次采样仅发起 1 次 Gemma 调用
    assert exit_code == 1
    assert len(captured_requests) == 2
    for req in captured_requests:
        assert "min_p" not in req
        assert "repeat_penalty" not in req

    # 确认全局默认值已被 try/finally 完整恢复
    assert renderer.DEFAULT_MIN_P == 0.05
    assert renderer.DEFAULT_REPEAT_PENALTY is None

    payload = json.loads((out_dir / "results.json").read_text(encoding="utf-8"))
    assert payload["mode"] == "replay-expression"
    assert payload["replay_source"] == str(src_json)
    assert payload["gemma_sampling"] == {
        "min_p": None,
        "repeat_penalty": None,
        "disable_stray_repair": True,
    }
    assert len(payload["samples"]) == 2
    for sample in payload["samples"]:
        for field in (
            "conversation_context", "cognition_input", "raw_semantic_packet",
            "expression_input", "expression_first_raw_reply", "expression_final_reply",
            "gemma_perf", "auto_diagnostics", "final_diagnostics", "elapsed_ms",
        ):
            assert field in sample
        assert sample["gemma_perf"]["prompt_tokens"] == 32
        assert sample["gemma_perf"]["completion_tokens"] == 16
        assert sample["gemma_perf"]["prompt_ms"] == 40.0
        assert sample["gemma_perf"]["predicted_ms"] == 200.0
        assert sample["gemma_perf"]["prompt_per_second"] == 800.0
        assert sample["gemma_perf"]["predicted_per_second"] == 80.0
        assert "P13_MULTILINGUAL_NOISE" in _issue_codes(sample["auto_diagnostics"])

    assert payload["summary"]["gemma_perf_avg"]["avg_prompt_per_second"] == 800.0
    assert payload["summary"]["gemma_perf_avg"]["avg_predicted_per_second"] == 80.0

    md_text = (out_dir / "report.md").read_text(encoding="utf-8")
    assert "语义包回放源" in md_text
    assert "表达层采样与修复配置" in md_text
    assert "表达层推理速度均值" in md_text
    assert "800.0 tok/s" in md_text
    assert "80.0 tok/s" in md_text


def test_replay_expression_mode_preserves_roleplay_action_parens(tmp_path: Path, monkeypatch):
    from Backend.chat_modules import semantic_reply_renderer as renderer

    src_dir = tmp_path / "src_rp"
    assert eval_harness.main(["--mode", "offline-check", "--output-dir", str(src_dir)]) == 0
    src_json = src_dir / "results.json"

    async def fake_rp_complete(_request: dict, _timeout: float) -> dict:
        return {
            "choices": [{"message": {"content": "（往旁边挪出一点位置，收拢前蹄靠着木柱）嗯哼……今天刚忙完。"}, "finish_reason": "stop"}],
            "usage": {"prompt_tokens": 40, "completion_tokens": 20},
            "timings": {"prompt_n": 40, "prompt_ms": 50.0, "prompt_per_second": 800.0, "predicted_n": 20, "predicted_ms": 250.0, "predicted_per_second": 80.0},
        }

    monkeypatch.setattr(renderer, "_complete", fake_rp_complete)
    out_dir = tmp_path / "replay_rp_out"
    exit_code = eval_harness.main([
        "--mode", "replay-expression",
        "--replay-packets-from", str(src_json),
        "--scenarios", "S10_marble_long_rp_action_repetition",
        "--samples", "1",
        "--output-dir", str(out_dir),
    ])
    assert exit_code == 0
    payload = json.loads((out_dir / "results.json").read_text(encoding="utf-8"))
    for sample in payload["samples"]:
        assert sample["error"] is None
        assert "（往旁边挪出一点位置，收拢前蹄靠着木柱）" in sample["expression_final_reply"]
