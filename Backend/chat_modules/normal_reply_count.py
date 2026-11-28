"""Recognize explicit current-turn paragraph counts and single-sentence requests.

Only affirmative output requests become a hard constraint. Topic quantities,
quoted instructions, ranges and references to numbered paragraphs are ignored.
"""
from __future__ import annotations

import re
import unicodedata


_NUMBERS = {"一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5, "六": 6,
            "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6}
_COUNT = re.compile(
    r"(?<![第\d.一二两三四五六七八九十百])(?P<n>[1-6一二两三四五六])\s*(?:个\s*)?"
    r"(?:自然段|段落|段(?:话|文字|回复)?|(?:条|个)?\s*(?:(?:普通|聊天|文字|全宽|独立)\s*)*(?:消息|回复|气泡))"
    r"|\b(?P<en>[1-6]|one|two|three|four|five|six)\s+(?:paragraphs?|messages?|bubbles?)\b", re.I)
_REQUEST = re.compile(r"说|回复|回答|写|发|聊|描述|描写|讲|分成|分为|分|用|给我|来|改成|改为|换成|要|正好|恰好|一共|总共|共计|合计|只|仅|就|"
                      r"\b(?:reply|respond|answer|write|send|give|use|in|exactly|only)\b", re.I)
_REQUEST_SUFFIX = re.compile(
    r"\s*(?:就好|就行|即可|回复|回答|够了|就(?:足?够(?:了)?|可以(?:了)?)(?=\s*(?:[，,。.!！?？；;\n]|$))|,\s*please\b)",
    re.I)
_NEGATIVE = re.compile(r"(?:不要|别|不用|无需|不必|不是|并非|不需要|不准|(?<!能)不能)[^，,。！？!?；;\n]{0,14}$|"
                      r"\b(?:not|don't|do not|no need to)\b[^,.;!?\n]{0,24}$", re.I)
_CANCEL = re.compile(r"(?:不(?:用|要|必)?限制|不限|不限定)\s*(?:回复|回答)?\s*(?:段数|数量)|"
                     r"段数\s*(?:不限|随意|自由)|不用限制|自由发挥|\bno paragraph limit\b", re.I)
_QUOTED = re.compile(r'''```[\s\S]*?```|`[^`\n]*`|“[^”]*”|‘[^’]*’|「[^」]*」|『[^』]*』|"[^"\n]*"|'''
                     r'''(?<![A-Za-z0-9])'[^'\n]*'(?![A-Za-z0-9])''')
_SENTENCE = re.compile(r"(?<![第\d.一二两三四五六七八九十百])[1一]\s*句(?:话|子)?|"
                       r"\b(?:one|1|(?:a\s+)?single)\s+sentence\b", re.I)
_SENTENCE_REQUEST = re.compile(r"(?:只|仅|就|正好|恰好|改成|改为|换成|用)(?:\s*(?:回(?:复|答)?|说|写|发|讲|用))?\s*$|"
                               r"(?:^|请|你|顺便)\s*(?:回(?:复|答)?|说|写|发|讲|概括|总结|描述)\s*$|"
                               r"^\s*(?:(?:please|(?:can|could|would)\s+you)\s+)?(?:(?:only|just)\s+)?"
                               r"(?:reply|respond|answer|write|send|give|use|tell|describe|summarize)\b|"
                               r"^\s*(?:please\s+)?(?:in|exactly|only|just)\s*$", re.I)
_SENTENCE_CANCEL = re.compile(r"(?:不(?:用|要|必)?限制|不限|不限定)\s*(?:回复|回答)?\s*句数|"
                              r"句数\s*(?:不限|随意|自由)|(?:不用|不必|不一定要)\s*(?:只|仅)?\s*"
                              r"(?:回答|回复|回|说|写|用)?\s*[1一]\s*句(?:话|子)?|\bno sentence limit\b", re.I)
_PART_SCOPE = re.compile(r"(?:^|[:：])\s*(?:在?第[\d一二两三四五六七八九十]+\s*(?:条|段|(?:个\s*)?气泡)|"
                         r"每\s*(?:条|段|(?:个\s*)?气泡)|"
                         r"(?:in\s+)?(?:each|the first|the second|the third)\s+(?:bubble|paragraph|message))", re.I)
_WHOLE_REPLY = re.compile(r"本轮|整轮|整个回复|总共|合计|\b(?:in total|overall)\b", re.I)
_ASCII_ACTION_SUFFIX = re.compile(
    r"(?:^|[。！？!?；;\n])\s*第\s*([1-6一二两三四五六])\s*(?:条|段|(?:个\s*)?气泡)"
    r"[^。！？!?；;\n]{0,100}?(?:随后|然后|最后|末尾|结尾|台词后(?:面)?)\s*(?:请\s*)?"
    r"(?:用|加)\s*(?:英文|半角|ASCII)\s*括号[^。！？!?；;\n]{0,12}(?:动作|神态|描写|补充说明)", re.I)
_ABBREVIATION = re.compile(r"\b(?:(?:Mr|Mrs|Ms|Dr|Prof|St|Jr|Sr|vs|[A-Z])\.|(?:[A-Za-z]\.){2,})(?=\s|$)")
_URL = re.compile(r"https?://[^\s。，！？；“”<>]+", re.I)
_SENTENCE_END = re.compile(r"[。！？!?]+|(?<!\.)\.(?!\.)(?=\s|$)")


def _explicit_count(message: str, pattern: re.Pattern, request: re.Pattern, cancel: re.Pattern) -> re.Match | None:
    text = unicodedata.normalize("NFKC", str(message or ""))
    text = _QUOTED.sub(" ", text)
    selected = None
    for match in pattern.finditer(text):
        section = re.split(r"[。！？!?；;\n]", text[:match.start()])[-1]
        before = re.split(r"[，,]", section)[-1]
        after = text[match.end():]
        if _PART_SCOPE.search(section) and not _WHOLE_REPLY.search(before):
            continue
        if re.search(r"[\d一二两三四五六七八九十]\s*(?:-|~|～|—|至|到|/|、)\s*$|"
                     r"\b(?:\d+|one|two|three|four|five|six)\s*(?:-|–|—|\bto\b|\bor\b)\s*$", before, re.I):
            continue
        if _NEGATIVE.search(before) or re.search(r"(?:上次|之前|刚才|以前|昨天|已经|写了|说了|发了)", before):
            continue
        if re.search(r"至少|至多|最多|最少|大约|差不多|不少于|不超过|如果|假如|假设|比如|例如|"
                     r"\b(?:at least|at most|up to|no more than|around|about|if|for example)\b", before, re.I):
            continue
        if request.search(before) or _REQUEST_SUFFIX.match(after):
            selected = match
    if selected and not cancel.search(text, selected.end()):
        return selected
    return None


def requested_reply_count(message: str) -> int | None:
    match = _explicit_count(message, _COUNT, _REQUEST, _CANCEL)
    if match is None:
        return None
    value = (match.group("n") or match.group("en")).lower()
    return int(value) if value.isdigit() else _NUMBERS[value]


def requested_single_sentence(message: str) -> bool:
    return _explicit_count(message, _SENTENCE, _SENTENCE_REQUEST, _SENTENCE_CANCEL) is not None


def requested_ascii_action_suffixes(message: str) -> set[int]:
    """Read explicit requests for an ASCII action suffix on a numbered bubble."""
    text = _QUOTED.sub(" ", unicodedata.normalize("NFKC", message))
    return {int(number) if number.isdigit() else _NUMBERS[number]
            for number in _ASCII_ACTION_SUFFIX.findall(text)}


def has_multiple_sentences(text: str) -> bool:
    """Count clearly separated sentences, leaving punctuation inside quotes alone."""
    protected = _QUOTED.sub("引用", text)
    protected = _URL.sub(lambda match: "链接。" if match.group().endswith(".") else "链接", protected)
    protected = _ABBREVIATION.sub(lambda match: match.group()[:-1], protected)
    sentences = _SENTENCE_END.split(protected)
    return sum(any(char.isalnum() for char in sentence) for sentence in sentences) > 1
