"""Score and authorize this reply's auxiliary expression before delivery."""
from __future__ import annotations

import re

from .expression_context import emoji_occurrences, user_expression_counts
from .harness_runtime import HarnessToolValidationError


_SCORE_RANGES = {
    "scene": (0, 3), "persona": (-1, 1), "value": (0, 2),
    "preference": (-2, 1), "recent": (0, 3),
}
_ENGAGEMENT = {"emoji": (3, 6), "sticker": (2, 3)}
_FACE = re.compile(
    r"[\u2639\u263A\U0001F600-\U0001F637\U0001F641-\U0001F644"
    r"\U0001F910-\U0001F915\U0001F917\U0001F920-\U0001F925\U0001F927-\U0001F92F"
    r"\U0001F970-\U0001F976\U0001F978-\U0001F97A"
    r"\U0001FAE0-\U0001FAE5\U0001FAE8-\U0001FAE9]\uFE0F?(?:\u200D[\u2194\u2195\u2601\U0001F4A8\U0001F4AB]\uFE0F?)?"
)


class ReplyExpressions:
    """Retain only the DeepSeek-approved options for the current turn."""

    def __init__(self):
        self.emoji_options = ()
        self.sticker_approved = False
        self.user_counts = {}

    def observe_user(self, window, batch):
        self.user_counts = user_expression_counts(window + batch)
        latest = user_expression_counts(batch)
        entries = {"recent_user_expression": self.user_counts}
        if any(latest[medium] and self.user_counts[medium] >= limits[0]
               for medium, limits in _ENGAGEMENT.items()):
            entries["engagement_instruction"] = (
                "用户本轮延续了近期频繁使用的表情。查看本轮实际媒介和场景，"
                "先用 decide_chat_expression 的 reaction 对对应媒介评分，再写回复。"
                "如用户明确拒绝该媒介则跳过；严肃场景或无价值可以打低分不发。"
            )
        return entries

    async def decide(self, arguments):
        medium = arguments["medium"]
        use = arguments["use"]
        if use == "none":
            if medium == "emoji":
                self.emoji_options = ()
            else:
                self.sticker_approved = False
            return {"approved": False, "withdrawn": True}
        options = tuple(dict.fromkeys(arguments.get("emoji_options", ())))
        if medium == "emoji":
            if not options:
                raise HarnessToolValidationError("必须给出实际可发送的 Emoji 候选。")
            for option in options:
                symbols = emoji_occurrences(option)
                if not symbols or "".join(symbols) != option or (use != "requested" and len(symbols) != 1):
                    raise HarnessToolValidationError("Emoji 候选必须是实际符号，自主表达的每个候选只能含一个符号。")

        if use == "requested":
            result = {"approved": True, "coexist_penalty": 0}
        else:
            scores = arguments.get("scores") or {}
            if any(type(scores.get(key)) is not int or not lo <= scores[key] <= hi
                   for key, (lo, hi) in _SCORE_RANGES.items()):
                raise HarnessToolValidationError("承接或主动表达须填写完整的五项分数。")

            other_selected = self.sticker_approved if medium == "emoji" else bool(self.emoji_options)
            penalty = int(other_selected)
            recent_user_count = self.user_counts.get(medium, 0)
            light, strong = _ENGAGEMENT[medium]
            bonus = (int(recent_user_count >= light) + int(recent_user_count >= strong)) if use == "reaction" else 0
            total = (scores["scene"] + scores["persona"] + scores["value"] + scores["preference"]
                     - scores["recent"] + bonus - penalty)
            lively = scores["persona"] == 1 and scores["scene"] >= 2
            minimum = 4 if medium == "emoji" and (use == "reaction" or lively) else 5
            eligible = scores["scene"] > 0 and scores["value"] > 0
            if medium == "emoji":
                options = tuple(option for option in options
                                if eligible and total >= minimum + (0 if _FACE.fullmatch(option) else 2))
                approved = bool(options)
            else:
                approved = eligible and total >= minimum
            result = {"approved": approved, "score": total, "minimum": minimum,
                      "coexist_penalty": penalty, "user_engagement_bonus": bonus}

        if medium == "emoji":
            self.emoji_options = options if result["approved"] else ()
            if self.emoji_options:
                result["emoji_options"] = list(self.emoji_options)
        elif medium == "sticker" and result["approved"]:
            self.sticker_approved = True
        return result

    def register(self, capability):
        capability("decide_chat_expression",
                   "DeepSeek 决定本轮是否用 Emoji 或图片表情包。按 media_expression 针对每种媒介独立评分，并先提交审批再发送。"
                   "reaction 承接当前用户的符号、表情包或明确情绪，proactive 是角色主动表达，requested 只用于用户当轮明确要求该媒介。"
                   "没有表达价值无需调用。需要撤销已提出的媒介用 none，撤销表情包前也取消暂存素材。Emoji 提供实际符号，候选由写作模型择一。", {
                       "type": "object",
                       "properties": {
                           "medium": {"type": "string", "enum": ["emoji", "sticker"]},
                           "use": {"type": "string", "enum": ["requested", "reaction", "proactive", "none"]},
                           "scores": {
                               "type": "object",
                               "properties": {key: {"type": "integer", "minimum": lo, "maximum": hi}
                                              for key, (lo, hi) in _SCORE_RANGES.items()},
                               "required": list(_SCORE_RANGES),
                               "additionalProperties": False,
                           },
                           "emoji_options": {"type": "array", "maxItems": 5,
                                             "items": {"type": "string", "minLength": 1, "maxLength": 64}},
                       },
                       "required": ["medium", "use"],
                       "additionalProperties": False,
                   }, self.decide)
