"""Character prompt length limits and validation helpers."""

from __future__ import annotations

from typing import Any, Mapping

from fastapi import HTTPException

CERTIFIED_CHARACTER_PROMPT_MAX_CHARS = 3000
USER_CHARACTER_PROMPT_MAX_CHARS = 2000


def _truthy(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return value != 0
    if isinstance(value, str):
        return value.strip().lower() in {"1", "true", "yes", "y", "on"}
    return False


def _is_system_name(value: Any) -> bool:
    return str(value or "").strip().lower() == "system"


def extract_character_prompt(char: Mapping[str, Any] | None) -> str:
    """Return canonical prompt text from a character mapping."""
    if not isinstance(char, Mapping):
        return ""
    raw = char.get("prompt")
    if raw is None:
        raw = char.get("persona")
    return "" if raw is None else str(raw)


def is_certified_character(
    char: Mapping[str, Any] | None = None,
    *,
    owner_username: str | None = None,
    is_official_source: bool | None = None,
    is_official_reference: bool | None = None,
    official_source_id: str | None = None,
    trust_client_fields: bool | None = None,
) -> bool:
    """Return True if the character is a certified/official (System) character.

    When authoritative server-side metadata (``owner_username`` or DB flags) is
    passed, client-supplied flags inside ``char`` are ignored by default so a
    regular user cannot spoof certification to bypass the 2,000-character limit.
    """
    has_server_context = (
        owner_username is not None
        or is_official_source is not None
        or is_official_reference is not None
        or official_source_id is not None
    )
    if _is_system_name(owner_username):
        return True
    if bool(is_official_source):
        return True
    if bool(is_official_reference):
        return True
    if str(official_source_id or "").strip():
        return True

    use_client_fields = (not has_server_context) if trust_client_fields is None else bool(trust_client_fields)
    if not use_client_fields or not isinstance(char, Mapping):
        return False

    if (
        _is_system_name(char.get("owner"))
        or _is_system_name(char.get("owner_raw"))
        or _is_system_name(char.get("publicOwner"))
        or _is_system_name(char.get("addedFrom"))
    ):
        return True
    if _truthy(char.get("isCertified") or char.get("is_certified")):
        return True
    if _truthy(char.get("isOfficialSource") or char.get("is_official_source")):
        return True
    if _truthy(char.get("isOfficialReference") or char.get("is_official_reference")):
        return True
    if str(char.get("officialSourceId") or char.get("official_source_id") or "").strip():
        return True
    return False


def character_prompt_limit(
    char: Mapping[str, Any] | None = None,
    *,
    owner_username: str | None = None,
    is_official_source: bool | None = None,
    is_official_reference: bool | None = None,
    official_source_id: str | None = None,
    trust_client_fields: bool | None = None,
) -> int:
    """Return the maximum allowed prompt length for a character."""
    if is_certified_character(
        char,
        owner_username=owner_username,
        is_official_source=is_official_source,
        is_official_reference=is_official_reference,
        official_source_id=official_source_id,
        trust_client_fields=trust_client_fields,
    ):
        return CERTIFIED_CHARACTER_PROMPT_MAX_CHARS
    return USER_CHARACTER_PROMPT_MAX_CHARS


def format_prompt_length_error(name: str, current_len: int, limit: int) -> str:
    display_name = str(name or "").strip() or "未命名角色"
    return f"角色「{display_name}」设定字数超出上限（当前 {current_len} 字，上限 {limit} 字），请精简后再保存"


def validate_character_prompt_length(
    char: Mapping[str, Any] | None = None,
    *,
    prompt: str | None = None,
    name: str | None = None,
    owner_username: str | None = None,
    is_official_source: bool | None = None,
    is_official_reference: bool | None = None,
    official_source_id: str | None = None,
    trust_client_fields: bool | None = None,
) -> int:
    """Validate character prompt length; raise HTTP 400 when over limit."""
    limit = character_prompt_limit(
        char,
        owner_username=owner_username,
        is_official_source=is_official_source,
        is_official_reference=is_official_reference,
        official_source_id=official_source_id,
        trust_client_fields=trust_client_fields,
    )
    resolved_prompt = extract_character_prompt(char) if prompt is None else str(prompt or "")
    current_len = len(resolved_prompt)
    if current_len > limit:
        resolved_name = name
        if resolved_name is None and isinstance(char, Mapping):
            resolved_name = str(char.get("name") or char.get("bio") or char.get("preview") or "").strip()
        raise HTTPException(
            status_code=400,
            detail=format_prompt_length_error(resolved_name or "未命名角色", current_len, limit),
        )
    return limit
