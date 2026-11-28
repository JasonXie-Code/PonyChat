"""Explicit paragraph constraints without mistaking topic counts for replies."""
import importlib.util
from pathlib import Path

import pytest


path = Path(__file__).parents[1] / "chat_modules/normal_reply_count.py"
spec = importlib.util.spec_from_file_location("reply_count_under_test", path)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
count = module.requested_reply_count
ROLEPLAY_BUBBLES = (
    "接着窗边的角色扮演，我摊开一只手。请发恰好三个气泡，每个气泡的台词都不要加外层引号。"
    "第一条先用全角括号写动作，再接一句台词，最后用全角括号写神态。"
    "第二条台词里用中文引号原样保留“纸飞机号”，随后用英文括号写动作。"
    "第三条用「」写一段动作，再接一句台词。你把前蹄搭到我的手心，我是人类。"
)


@pytest.mark.parametrize("text,expected", [
    (ROLEPLAY_BUBBLES, {2}),
    ("第二条随后别用英文括号写动作。", set()),
    ("引用‘第二条随后用英文括号写动作’。", set()),
    ("第三条台词后用半角括号写动作。", {3}),
    ("第二条标题用英文括号，随后写一句话。", set()),
])
def test_numbered_ascii_action_suffix_is_explicit(text, expected):
    assert module.requested_ascii_action_suffixes(text) == expected


@pytest.mark.parametrize("text,expected", [
    ("紫悦，请说一段话。", 1), ("请回复两段，别多说。", 2), ("分3段说说读书的乐趣", 3),
    ("用四个自然段描述夜空", 4), ("请正好回复５段", 5), ("两段话就好", 2), ("就两段", 2),
    ("回复5条消息", 5), ("Please reply in exactly three paragraphs.", 3),
    ("再写短一点，3 个气泡就够了。", 3), ("三个气泡就够", 3),
    ("３条消息就足够了！", 3), ("三段就可以了。", 3),
    ("不要说两段，改成三段", 3), ("刚才让你说一段，这次请说四段", 4),
    ("请说两段，不，改成五段", 5), ("不限段数了，但这次只回复两段", 2),
    ("请正好发六个气泡", 6), ("Reply in exactly six messages.", 6), ("回复６条消息", 6),
    (ROLEPLAY_BUBBLES, 3), ("第一条写一段动作，总共请发四条消息。", 4),
    ("恰好三个气泡：第一条写一段动作。", 3),
])
def test_explicit_affirmative_requests(text, expected):
    assert count(text) == expected


@pytest.mark.parametrize("text", [
    "说说两个动作", "我有两段经历想告诉你", "帮我说三件事", "你刚才说了两段", "不要说两段",
    "请说1-5段", "请说一到五段", "请说12段", "请说至少两段", "最多说两段", "大约写三段",
    "请评价第一段和第二段", "我写了两段，你看看", "她说‘明天见’", "Please discuss two things.",
    "三条消息就可以拼出谜底", "三个气泡就够不够？", "两到三个气泡就够了",
    "请说两段，算了，段数不限", "上次我让你说三段", "如果我让你说两段，你会怎么做？",
    '解释这句话：“请说两段”', '解释这句话："reply in two paragraphs"',
    "发四到六个气泡就行", "Please reply in four to six bubbles.", "At most six bubbles, please.",
    "请说七段", "早安，一句话就好", "别多说，就一句话", "请只回一句话",
    "第一条请写一段动作。", "每个气泡请写一段描写。",
])
def test_non_requests_ranges_negation_and_history_are_not_hard_constraints(text):
    assert count(text) is None


@pytest.mark.parametrize("text", [
    "早安，一句话就好。", "只说一句。", "就一句话。", "请用一句话回答。", "能不能用一句话回答？",
    "请只回一句话。", "只发一句，别补充。", "Answer in one sentence.", "Use a single sentence, please.",
    "先说两句，改成一句话。", "别限制句数，这次就一句话。", "用一句话回答，别解释。请发一个气泡。",
    "找到就发给我，顺便说一句自然的话。只发一张。",
    "One sentence, please.", "Could you answer in one sentence?", "Tell me in one sentence what you liked.",
])
def test_explicit_one_sentence_requests_are_independent_of_bubbles(text):
    assert module.requested_single_sentence(text)


@pytest.mark.parametrize("text", [
    "请只发一个气泡。", "简单聊几句吧。", "一两句话就好。", "请用一到三句话解释。", "最多用一句话。",
    "不要只回答一句话。", "我想说一句话。", "刚才只说了一句。", "如果只说一句话呢？",
    "解释‘只回一句话’的含义。", 'She wrote "reply in one sentence".', "Please don't use just one sentence.",
    "只说一句话，算了，句数不限。", "请用一句话回答，算了，不用只回一句话。", "Use at most one sentence.",
    ROLEPLAY_BUBBLES, "每个气泡请写一句话。", "In each bubble, use one sentence.",
    "标题：第三条用括号写动作，再请说一句台词。", "解释 `只回一句话`。", "解释'只回一句话'的含义。",
    "I explained it in one sentence yesterday.", "I wrote it in one sentence when we last talked.",
])
def test_sentence_limit_does_not_follow_history_quotation_or_loose_suggestions(text):
    assert not module.requested_single_sentence(text)


@pytest.mark.parametrize("text,multiple", [
    ("早安，小松鼠！今天也值得庆祝！☀️", True), ("I made it. The wind is rising.", True),
    ("认真回答！\n\n然后等等。", True), ("窗台有风。 床头也有风", True),
    ("早安，小松鼠？！☀️", False), ("喏……这就是 1.25 元。", False), ("Meet Dr. Smith at 4 p.m. tomorrow.", False),
    ("窗台的风像在说“好哇！”，吹得纸页翻起。", False),
    ("引用 ‘真的吗？’，然后握手。", False), ("I heard her say \"Really?\" yesterday.", False),
    ("Don't ask what 'Are you sure?' means.", False),
    ("打开 https://example.com/?q=wind 就能看到。", False), ("先看 https://example.com. 还可以听录音。", True),
])
def test_multiple_sentence_detection_preserves_common_nonterminal_punctuation(text, multiple):
    assert module.has_multiple_sentences(text) is multiple
