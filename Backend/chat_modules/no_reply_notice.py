"""Structured user-facing no-reply classification and hints for normal chat."""
from __future__ import annotations

import re
from typing import Any


NO_REPLY_KINDS = frozenset({
    "character_silence",
    "user_stop",
    "character_dead",
    "system_skip",
})

_GENERIC_NAME_PLACEHOLDERS = frozenset({"角色", "主角色", "未知角色", "unknown"})
_MACHINE_ID_RE = re.compile(r"^(?:char_|conv_|role_|guest_)?[A-Za-z0-9_-]{8,}$")

_DEAD_EXACT = frozenset({
    "character_already_dead",
    "character_dead",
    "dead",
    "lifecycle_dead",
})
_DEAD_SUBSTRINGS = (
    "already_dead",
    "character_dead",
    "角色已死亡",
    "已死亡",
    "已无法回应",
    "死亡沉默",
)

_USER_STOP_EXACT = frozenset({
    "user_stop",
    "user_requested_stop",
    "stop",
    "stopped_by_user",
    "speaker_router_stop",
})
_USER_STOP_REASON_CN_RE = re.compile(
    r"(?:用户|对方).{0,12}(?:要求|让|叫|希望|指示|说).{0,8}(?:停止|暂停|别|不要|不用|不必|暂不|不再|闭嘴|安静|静音|沉默)"
    r"|(?:要求|请求|指示)(?:停止|暂不|不再)(?:回复|发言|接话|说话)"
    r"|按用户要求(?:停止|暂不|不再|静音|沉默)"
    r"|用户不想(?:继续|聊天|听|回复)"
)
_USER_STOP_REASON_EN_RE = re.compile(
    r"(?:user.{0,28}(?:stop|quiet|shut up|don'?t reply|do not reply|no reply|pause|cease|silence)"
    r"|requested.{0,16}(?:stop|silence|no reply|pause)"
    r"|stop[_\s-]?command)",
    re.IGNORECASE,
)

_SYSTEM_SKIP_EXACT = frozenset({
    "system_skip",
    "handoff",
    "group_chat_skip",
    "no_speaker",
    "no_speakers",
    "multi_speaker_empty",
    "empty_delivery",
    "skipped",
    "not_addressed",
    "addressed_other_character",
})
_SYSTEM_SKIP_SUBSTRINGS = (
    "system_skip",
    "group_chat_skip",
    "no_speaker",
    "handoff",
    "交由其他角色",
    "转交其他角色",
    "其他角色发言",
    "群聊跳过",
    "非本轮发言者",
    "无发言角色",
)

_EXPLICIT_USER_STOP_CN_RE = re.compile(
    r"^(?:好的|好吧|行|嗯|算了|等等|先)?[，,、\s]*(?:先|暂时|请)?"
    r"(?:不要|别|不用|不必|别再|不要再|停止|暂停)"
    r"(?:再|继续)?"
    r"(?:回我|回复我?|回消息|回话|说话|发言|接话|聊天|发消息|出声)"
    r"(?:了|吧|啦|哈|哦|啊)?[。！!？?\s~～]*$"
)
_EXPLICIT_USER_STOP_SHORT_CN_RE = re.compile(
    r"^(?:请)?(?:闭嘴|安静点?|先安静一下?|别吵了?|暂不回复|停止回复|暂停回复|不用回了|别回了)[。！!？?\s~～]*$"
)
_EXPLICIT_USER_STOP_EN_RE = re.compile(
    r"^(?:please\s+)?"
    r"(?:stop\s+(?:replying|talking|responding|messaging)(?:\s+to\s+me)?"
    r"|(?:don'?t|do\s+not)\s+(?:reply|respond|talk|message)(?:\s+to\s+me)?"
    r"|be\s+quiet|shut\s+up|no\s+reply(?:\s+needed)?)"
    r"[.!?\s]*$",
    re.IGNORECASE,
)


def _looks_like_machine_id(value: str, request: Any = None) -> bool:
    candidate = str(value or "").strip()
    if not candidate:
        return True
    if candidate in _GENERIC_NAME_PLACEHOLDERS:
        return True
    if request is not None:
        raw_ids = {
            str(getattr(request, "character_id", "") or "").strip(),
            str(getattr(request, "_normal_speaker_character_id", "") or "").strip(),
        }
        raw_ids.discard("")
        if candidate in raw_ids and _MACHINE_ID_RE.match(candidate):
            return True
    return False


def resolve_no_reply_character_name(request: Any) -> str:
    if request is None:
        return ""
    for attr in ("_normal_speaker_character_name", "_normal_main_character_name"):
        val = str(getattr(request, attr, "") or "").strip()
        if val and not _looks_like_machine_id(val, request):
            return val
    return ""


def latest_user_text_from_request(request: Any) -> str:
    if request is None:
        return ""
    for msg in reversed(getattr(request, "messages", None) or []):
        role = msg.get("role") if isinstance(msg, dict) else getattr(msg, "role", None)
        hidden = (
            bool(msg.get("isHidden") or msg.get("is_hidden"))
            if isinstance(msg, dict)
            else bool(getattr(msg, "isHidden", False) or getattr(msg, "is_hidden", False))
        )
        if role == "user" and not hidden:
            content = msg.get("content") if isinstance(msg, dict) else getattr(msg, "content", "")
            return str(content or "").strip()
    return ""


def is_explicit_user_stop_text(text: str | None) -> bool:
    raw = str(text or "").strip()
    if not raw or len(raw) > 80:
        return False
    return bool(
        _EXPLICIT_USER_STOP_CN_RE.match(raw)
        or _EXPLICIT_USER_STOP_SHORT_CN_RE.match(raw)
        or _EXPLICIT_USER_STOP_EN_RE.match(raw)
    )


def classify_no_reply_kind(
    reason: str | None = None,
    *,
    explicit_kind: str | None = None,
    user_text: str | None = None,
) -> str:
    explicit = str(explicit_kind or "").strip().lower()
    if explicit in NO_REPLY_KINDS:
        return explicit

    raw_reason = str(reason or "").strip()
    lower_reason = raw_reason.lower()

    if lower_reason in _DEAD_EXACT or any(token in lower_reason or token in raw_reason for token in _DEAD_SUBSTRINGS):
        return "character_dead"

    if (
        lower_reason in _USER_STOP_EXACT
        or _USER_STOP_REASON_CN_RE.search(raw_reason)
        or _USER_STOP_REASON_EN_RE.search(raw_reason)
    ):
        return "user_stop"

    if lower_reason in _SYSTEM_SKIP_EXACT or any(
        token in lower_reason or token in raw_reason for token in _SYSTEM_SKIP_SUBSTRINGS
    ):
        return "system_skip"

    if is_explicit_user_stop_text(user_text):
        return "user_stop"

    if not raw_reason:
        return "system_skip"

    return "character_silence"


def build_no_reply_hint(no_reply_kind: str, character_name: str | None = None) -> str:
    kind = str(no_reply_kind or "").strip().lower()
    name = str(character_name or "").strip()
    if name in _GENERIC_NAME_PLACEHOLDERS:
        name = ""

    if kind == "character_silence":
        return f"{name}看到了消息，但暂时没有回复" if name else "对方看到了消息，但暂时没有回复"
    if kind == "user_stop":
        return "已按你的要求暂不回复"
    if kind == "character_dead":
        return f"{name}已无法回应（@{name} 可唤起残响）" if name else "对方已无法回应（@名字 可唤起残响）"
    return "本轮无角色回应"


def build_no_reply_fields(
    *,
    reason: str | None = None,
    no_reply_kind: str | None = None,
    character_name: str | None = None,
    request: Any = None,
    user_text: str | None = None,
) -> dict[str, Any]:
    resolved_name = str(character_name or "").strip()
    if not resolved_name or _looks_like_machine_id(resolved_name, request):
        resolved_name = resolve_no_reply_character_name(request)
    resolved_user_text = user_text if user_text is not None else latest_user_text_from_request(request)
    kind = classify_no_reply_kind(
        reason,
        explicit_kind=no_reply_kind,
        user_text=resolved_user_text,
    )
    hint = build_no_reply_hint(kind, character_name=resolved_name)
    return {
        "no_reply": True,
        "no_reply_kind": kind,
        "no_reply_hint": hint,
    }


def extract_clean_no_reply_fields(events: list[dict[str, Any]]) -> dict[str, Any] | None:
    if not events:
        return None
    found: dict[str, Any] | None = None
    for event in events:
        if not isinstance(event, dict):
            continue
        etype = event.get("type")
        if etype in {"error", "cancelled", "quota_exceeded"} or event.get("error"):
            return None
        if etype in {"assistant_paragraph", "assistant_asset", "reply"}:
            return None
        if event.get("no_reply") is True and event.get("no_reply_kind") and event.get("no_reply_hint"):
            found = {
                "no_reply": True,
                "no_reply_kind": str(event["no_reply_kind"]),
                "no_reply_hint": str(event["no_reply_hint"]),
            }
    return found
