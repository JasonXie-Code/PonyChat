"""Local 12B arbiter and deterministic scoring for Temporary Group Chat Auto-Continue."""
from __future__ import annotations

import asyncio
from contextlib import closing
import json
import logging
from pathlib import Path
import re
import sqlite3
from typing import Any

import httpx

from .TempGroupPrompts import (
    TEMP_GROUP_ARBITER_SYSTEM,
    TEMP_GROUP_PERSONA_BETWEEN_TURNS_SYSTEM,
    TEMP_GROUP_PERSONA_MID_TURN_LISTENER_SYSTEM,
    TEMP_GROUP_PERSONA_MID_TURN_SPEAKER_SYSTEM,
)
from .temp_group_session import DEFAULT_MAX_AUTO_CONTINUE, resolve_db_path

logger = logging.getLogger(__name__)

try:
    from .semantic_reply_renderer import ENDPOINT as ARBITER_ENDPOINT, MODEL as ARBITER_MODEL
except Exception:
    ARBITER_MODEL = "gemma4-12b-hauhau-balanced"
    ARBITER_ENDPOINT = "http://127.0.0.1:18797/v1/chat/completions"

SPEAKING_SCORE_THRESHOLD = 5
MID_TURN_CUT_IN_MIN_SCORE = 8
MID_TURN_CUT_IN_MIN_MARGIN = 2
MID_TURN_CUT_IN_HIGH_SCORE = 9
MID_TURN_MIN_SPOKEN_CHARS = 9
PAUSE_OVERRIDE_MIN_SCORE = 6
IMMEDIATE_REPEAT_PENALTY = 4
CONSECUTIVE_REPEAT_PENALTY = 7
SILENT_FRESHNESS_BONUS = 1
SILENT_FRESHNESS_MIN_TURNS = 2
ARBITER_TIMEOUT_SECONDS = 25.0
PERSONA_SCORE_TIMEOUT_SECONDS = 25.0
PERSONA_EXCERPT_MAX_CHARS = 320

_THINK_BLOCK_RE = re.compile(r"<(?:think|thinking)>[\s\S]*?(?:</(?:think|thinking)>|$)", re.IGNORECASE)
_FENCE_JSON_RE = re.compile(r"```(?:json)?\s*([\s\S]*?)```", re.IGNORECASE)
_ACTION_PAREN_RE = re.compile(r"（[^）]*）|\([^)]*\)")
_SPOKEN_CHAR_RE = re.compile(r"[\u3400-\u9fffA-Za-z0-9]")
_PERSONA_EXCERPT_CACHE: dict[tuple[str, str, str], str] = {}


def spoken_dialogue_char_count(text: str | None) -> int:
    """Count spoken CJK/alphanumeric characters outside action parentheses."""
    raw = str(text or "").strip()
    if not raw or raw == "(asset)":
        return 0
    spoken = _ACTION_PAREN_RE.sub("", raw).strip()
    if not spoken:
        return 0
    return len(_SPOKEN_CHAR_RE.findall(spoken))


def is_bubble_eligible_for_mid_turn_cut_in(text: str | None) -> bool:
    """Return True when the latest bubble has enough spoken dialogue to justify a mid-turn cut-in check."""
    return spoken_dialogue_char_count(text) >= MID_TURN_MIN_SPOKEN_CHARS


def count_spoken_bubbles(delivered_bubbles: list[str] | None) -> int:
    """Count delivered bubbles that contain actual spoken text outside action parentheses."""
    count = 0
    for item in delivered_bubbles or []:
        text = str(item or "").strip()
        if not text or text == "(asset)":
            continue
        if _ACTION_PAREN_RE.sub("", text).strip():
            count += 1
    return count


def clear_persona_excerpt_cache() -> None:
    _PERSONA_EXCERPT_CACHE.clear()


def _compose_persona_excerpt(data: dict[str, Any] | None, prompt_text: str, bio_text: str, fallback_name: str) -> str:
    parts: list[str] = []
    if isinstance(data, dict):
        for key in ("profilePersonality", "profileIntro", "bio", "description", "profileInterests", "profileMbti"):
            val = str(data.get(key) or "").strip()
            if val and val not in parts:
                parts.append(val)
    clean_bio = str(bio_text or "").strip()
    if clean_bio and clean_bio not in parts:
        parts.append(clean_bio)
    clean_prompt = str(prompt_text or "").strip()
    if clean_prompt:
        parts.append(clean_prompt[:280])
    combined = " | ".join(p for p in parts if p).strip()
    if not combined:
        combined = str(fallback_name or "").strip()
    return combined[:PERSONA_EXCERPT_MAX_CHARS]


def load_participant_persona_excerpt(
    db_path: Any,
    username: str,
    character_id: str,
    *,
    fallback_name: str = "",
) -> str:
    """Load and cache a compact persona excerpt for one participant from SQLite."""
    cid = str(character_id or "").strip()
    uname = str(username or "").strip()
    resolved_db = resolve_db_path(db_path)
    if not cid:
        return str(fallback_name or "").strip()
    cache_key = (resolved_db, uname, cid)
    cached = _PERSONA_EXCERPT_CACHE.get(cache_key)
    if cached is not None:
        return cached
    if not resolved_db or not Path(resolved_db).is_file():
        return str(fallback_name or cid).strip()

    excerpt = ""
    try:
        with closing(sqlite3.connect(resolved_db, timeout=2.0)) as conn:
            conn.row_factory = sqlite3.Row
            cols = {row[1] for row in conn.execute("PRAGMA table_info(characters)").fetchall()}
            if not cols or "id" not in cols:
                return str(fallback_name or cid).strip()
            select_cols = ["c.name"]
            select_cols.append("c.data" if "data" in cols else "'' AS data")
            select_cols.append("c.prompt" if "prompt" in cols else "'' AS prompt")
            select_cols.append("c.bio" if "bio" in cols else "'' AS bio")
            select_cols.append("c.official_source_id" if "official_source_id" in cols else "NULL AS official_source_id")
            select_cols.append(
                "COALESCE(c.is_official_reference, 0) AS is_official_reference"
                if "is_official_reference" in cols
                else "0 AS is_official_reference"
            )
            col_sql = ", ".join(select_cols)
            row = None
            if uname and "user_id" in cols:
                row = conn.execute(
                    f"SELECT {col_sql} FROM characters c JOIN users u ON u.id = c.user_id "
                    "WHERE u.username = ? AND c.id = ? LIMIT 1",
                    (uname, cid),
                ).fetchone()
            if row is None:
                row = conn.execute(
                    f"SELECT {col_sql} FROM characters c WHERE c.id = ? LIMIT 1",
                    (cid,),
                ).fetchone()
            if row is not None:
                raw_data = {}
                try:
                    parsed = json.loads(row["data"] or "{}")
                    if isinstance(parsed, dict):
                        raw_data = parsed
                except Exception:
                    raw_data = {}
                prompt_text = str(row["prompt"] or "")
                bio_text = str(row["bio"] or "")
                official_src = str(row["official_source_id"] or "").strip()
                if int(row["is_official_reference"] or 0) == 1 and official_src and "is_official_source" in cols:
                    src_cols = ["data" if "data" in cols else "'' AS data"]
                    src_cols.append("prompt" if "prompt" in cols else "'' AS prompt")
                    src_cols.append("bio" if "bio" in cols else "'' AS bio")
                    src_row = conn.execute(
                        f"SELECT {', '.join(src_cols)} FROM characters WHERE id = ? AND COALESCE(is_official_source, 0) = 1 LIMIT 1",
                        (official_src,),
                    ).fetchone()
                    if src_row is not None:
                        try:
                            src_data = json.loads(src_row["data"] or "{}")
                            if isinstance(src_data, dict):
                                merged = dict(src_data)
                                merged.update({k: v for k, v in raw_data.items() if v})
                                raw_data = merged
                        except Exception:
                            pass
                        if not prompt_text and src_row["prompt"]:
                            prompt_text = str(src_row["prompt"] or "")
                        if not bio_text and src_row["bio"]:
                            bio_text = str(src_row["bio"] or "")
                excerpt = _compose_persona_excerpt(
                    raw_data,
                    prompt_text,
                    bio_text,
                    str(row["name"] or fallback_name or cid),
                )
    except Exception as exc:
        logger.debug("[TempGroupArbiter] persona excerpt load failed cid=%s: %s", cid[:12], exc)

    final_excerpt = excerpt or str(fallback_name or cid).strip()
    if len(_PERSONA_EXCERPT_CACHE) >= 512:
        _PERSONA_EXCERPT_CACHE.clear()
    _PERSONA_EXCERPT_CACHE[cache_key] = final_excerpt
    return final_excerpt


def _resolve_participant_personas(
    participants: list[dict[str, Any]],
    *,
    db_path: Any = None,
    username: str = "",
) -> list[dict[str, Any]]:
    enriched: list[dict[str, Any]] = []
    for p in participants or []:
        if not isinstance(p, dict):
            continue
        cid = str(p.get("character_id") or "").strip()
        if not cid:
            continue
        name = str(p.get("name") or cid).strip() or cid
        excerpt = str(p.get("persona_excerpt") or "").strip()
        if not excerpt:
            excerpt = load_participant_persona_excerpt(db_path, username, cid, fallback_name=name)
        enriched.append({
            "character_id": cid,
            "name": name,
            "is_primary": bool(p.get("is_primary", False)),
            "persona_excerpt": excerpt[:PERSONA_EXCERPT_MAX_CHARS],
        })
    return enriched


def _msg_get(msg: Any, key: str, default: Any = None) -> Any:
    if isinstance(msg, dict):
        return msg.get(key, default)
    return getattr(msg, key, default)


def _is_summary_placeholder(msg: Any) -> bool:
    try:
        from .state import is_summary_placeholder_message
        return bool(is_summary_placeholder_message(msg))
    except Exception:
        return False


def filter_non_thought_messages(
    messages: list[Any],
    *,
    main_character_id: str,
    main_name: str = "",
    limit: int = 16,
) -> list[dict[str, Any]]:
    """Return recent visible non-thought turns for arbiter context."""
    raw_list = list(messages or [])
    visible: list[Any] = []
    for msg in raw_list:
        if _msg_get(msg, "isHidden", False) or _msg_get(msg, "is_hidden", False):
            continue
        if _is_summary_placeholder(msg):
            continue
        role = str(_msg_get(msg, "role", "") or "").strip().lower()
        if role not in {"user", "assistant"}:
            continue
        visible.append(msg)

    filtered: list[dict[str, Any]] = []
    i = 0
    n = len(visible)
    main_id = str(main_character_id or "").strip()
    main_label = str(main_name or main_id or "primary").strip()
    while i < n:
        msg = visible[i]
        role = str(_msg_get(msg, "role", "") or "").strip().lower()
        sys_inst = str(_msg_get(msg, "system_instruction", "") or "").strip().lower()
        if role == "user" and sys_inst == "thought":
            # Skip thought prompt and the consecutive private thought assistant turn(s).
            i += 1
            while i < n and str(_msg_get(visible[i], "role", "") or "").strip().lower() == "user" and (
                str(_msg_get(visible[i], "system_instruction", "") or "").strip().lower() == "thought"
            ):
                i += 1
            while i < n and str(_msg_get(visible[i], "role", "") or "").strip().lower() == "assistant":
                i += 1
            continue
        content = str(_msg_get(msg, "content", "") or "").strip()
        if content:
            if role == "user":
                filtered.append({
                    "role": "user",
                    "speaker_id": "user",
                    "speaker_name": "user",
                    "content": content[:600],
                })
            else:
                sid = str(_msg_get(msg, "speaker_character_id", "") or _msg_get(msg, "speakerCharacterId", "") or "").strip() or main_id
                sname = str(_msg_get(msg, "speaker_name", "") or _msg_get(msg, "speakerName", "") or "").strip()
                if not sname:
                    sname = main_label if sid == main_id else sid
                filtered.append({
                    "role": "assistant",
                    "speaker_id": sid,
                    "speaker_name": sname,
                    "content": content[:600],
                })
        i += 1
    return filtered[-max(1, int(limit or 16)):]


def _default_raw_decision() -> dict[str, Any]:
    return {
        "scene_changed": False,
        "dissolve": False,
        "dissolve_reason": "",
        "leaving_character_ids": [],
        "not_following_character_ids": [],
        "scores": {},
        "pause_for_user": False,
    }


def _extract_json_object_text(raw_text: str) -> str:
    text = _THINK_BLOCK_RE.sub("", str(raw_text or "")).strip()
    fence = _FENCE_JSON_RE.search(text)
    if fence:
        text = fence.group(1).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start >= 0 and end > start:
        return text[start:end + 1]
    return text


def parse_arbiter_json(raw_text: str) -> dict[str, Any]:
    base = _default_raw_decision()
    candidate = _extract_json_object_text(raw_text)
    if not candidate:
        return base
    try:
        parsed = json.loads(candidate)
    except Exception:
        return base
    if not isinstance(parsed, dict):
        return base
    raw_scores = parsed.get("scores")
    scores: dict[str, dict[str, Any]] = {}
    if isinstance(raw_scores, dict):
        for cid, val in raw_scores.items():
            key = str(cid or "").strip()
            if not key:
                continue
            if isinstance(val, dict):
                raw_num = val.get("score", 0)
                reason = str(val.get("reason") or "").strip()[:160]
            else:
                raw_num = val
                reason = ""
            try:
                num = int(round(float(raw_num)))
            except (TypeError, ValueError):
                num = 0
            scores[key] = {"score": max(0, min(10, num)), "reason": reason}
    leaving = parsed.get("leaving_character_ids")
    not_following = parsed.get("not_following_character_ids")
    return {
        "scene_changed": bool(parsed.get("scene_changed", False)),
        "dissolve": bool(parsed.get("dissolve", False)),
        "dissolve_reason": str(parsed.get("dissolve_reason") or "").strip()[:200],
        "leaving_character_ids": [str(x).strip() for x in (leaving if isinstance(leaving, list) else []) if str(x or "").strip()],
        "not_following_character_ids": [str(x).strip() for x in (not_following if isinstance(not_following, list) else []) if str(x or "").strip()],
        "scores": scores,
        "pause_for_user": bool(parsed.get("pause_for_user", False)),
    }


async def _complete_arbiter(payload: dict[str, Any], timeout_seconds: float) -> dict[str, Any]:
    """Direct local 12B call — 0 points / free, never billed to user quota."""
    async with httpx.AsyncClient(timeout=timeout_seconds, trust_env=False) as client:
        response = await client.post(ARBITER_ENDPOINT, json=payload)
        response.raise_for_status()
        return response.json()


def build_arbiter_payload(
    *,
    recent_messages: list[dict[str, Any]],
    current_scene: dict[str, Any] | None,
    participants: list[dict[str, Any]],
    latest_event: str,
    last_speaker_id: str,
) -> dict[str, Any]:
    user_obj = {
        "latest_event": str(latest_event or "character_turn"),
        "current_scene": current_scene or {},
        "participants": [
            {
                "character_id": str(p.get("character_id") or ""),
                "name": str(p.get("name") or ""),
                "is_primary": bool(p.get("is_primary", False)),
            }
            for p in (participants or [])
            if isinstance(p, dict) and p.get("character_id")
        ],
        "last_speaker_id": str(last_speaker_id or ""),
        "recent_messages": list(recent_messages or [])[-16:],
    }
    return {
        "model": ARBITER_MODEL,
        "messages": [
            {"role": "system", "content": TEMP_GROUP_ARBITER_SYSTEM},
            {"role": "user", "content": json.dumps(user_obj, ensure_ascii=False)},
        ],
        "chat_template_kwargs": {"enable_thinking": False},
        "response_format": {"type": "json_object"},
        "temperature": 0.1,
        "max_tokens": 512,
        "stream": False,
    }


def parse_persona_score_json(raw_text: str, character_id: str = "") -> dict[str, Any]:
    candidate = _extract_json_object_text(raw_text)
    if not candidate:
        return {"score": 0, "reason": "", "hook": "", "ok": False}
    try:
        parsed = json.loads(candidate)
    except Exception:
        return {"score": 0, "reason": "", "hook": "", "ok": False}
    if not isinstance(parsed, dict):
        return {"score": 0, "reason": "", "hook": "", "ok": False}
    if "score" in parsed:
        raw_num = parsed.get("score", 0)
        reason = str(parsed.get("reason") or "").strip()[:120]
        hook = str(parsed.get("hook") or parsed.get("cut_in_hook") or "").strip()[:160]
    elif character_id and isinstance(parsed.get("scores"), dict) and character_id in parsed["scores"]:
        entry = parsed["scores"][character_id]
        if isinstance(entry, dict):
            raw_num = entry.get("score", 0)
            reason = str(entry.get("reason") or "").strip()[:120]
            hook = str(entry.get("hook") or parsed.get("cut_in_hook") or "").strip()[:160]
        else:
            raw_num = entry
            reason = ""
            hook = str(parsed.get("cut_in_hook") or "").strip()[:160]
    else:
        return {"score": 0, "reason": "", "hook": "", "ok": False}
    try:
        num = int(round(float(raw_num)))
    except (TypeError, ValueError):
        num = 0
    return {
        "score": max(0, min(10, num)),
        "reason": reason,
        "hook": hook,
        "ok": True,
    }


def build_persona_score_payload(
    *,
    participant: dict[str, Any],
    recent_messages: list[dict[str, Any]],
    current_scene: dict[str, Any] | None,
    participants: list[dict[str, Any]],
    phase: str,
    current_speaker_id: str = "",
    current_speaker_name: str = "",
    delivered_bubbles: list[str] | None = None,
    remaining_bubble_count: int = 0,
    latest_event: str = "character_turn",
    last_speaker_id: str = "",
) -> dict[str, Any]:
    cid = str(participant.get("character_id") or "").strip()
    cname = str(participant.get("name") or cid).strip() or cid
    persona = str(participant.get("persona_excerpt") or cname).strip()[:PERSONA_EXCERPT_MAX_CHARS]
    delivered = [str(b or "").strip()[:400] for b in (delivered_bubbles or []) if str(b or "").strip()]

    if phase == "mid_turn":
        spoken_count = count_spoken_bubbles(delivered)
        if cid == current_speaker_id:
            sys_prompt = TEMP_GROUP_PERSONA_MID_TURN_SPEAKER_SYSTEM.format(
                character_name=cname,
                persona_excerpt=persona,
                delivered_count=len(delivered),
                delivered_spoken_count=spoken_count,
                remaining_bubble_count=max(0, int(remaining_bubble_count or 0)),
            )
        else:
            sys_prompt = TEMP_GROUP_PERSONA_MID_TURN_LISTENER_SYSTEM.format(
                character_name=cname,
                persona_excerpt=persona,
                current_speaker_name=str(current_speaker_name or current_speaker_id or ""),
            )
        user_obj: dict[str, Any] = {
            "phase": "mid_turn",
            "target_character_id": cid,
            "target_character_name": cname,
            "current_speaker_id": str(current_speaker_id or ""),
            "current_speaker_name": str(current_speaker_name or current_speaker_id or ""),
            "latest_bubble": delivered[-1] if delivered else "",
            "delivered_bubbles_so_far": delivered,
            "delivered_count": len(delivered),
            "delivered_spoken_count": spoken_count,
            "remaining_bubble_count": max(0, int(remaining_bubble_count or 0)),
            "current_scene": current_scene or {},
            "participants": [
                {
                    "character_id": str(p.get("character_id") or ""),
                    "name": str(p.get("name") or ""),
                    "is_primary": bool(p.get("is_primary", False)),
                }
                for p in (participants or [])
                if isinstance(p, dict) and p.get("character_id")
            ],
            "recent_messages": list(recent_messages or [])[-12:],
        }
    else:
        sys_prompt = TEMP_GROUP_PERSONA_BETWEEN_TURNS_SYSTEM.format(
            character_name=cname,
            persona_excerpt=persona,
        )
        user_obj = {
            "phase": "between_turns",
            "target_character_id": cid,
            "target_character_name": cname,
            "latest_event": str(latest_event or "character_turn"),
            "last_speaker_id": str(last_speaker_id or ""),
            "current_scene": current_scene or {},
            "participants": [
                {
                    "character_id": str(p.get("character_id") or ""),
                    "name": str(p.get("name") or ""),
                    "is_primary": bool(p.get("is_primary", False)),
                }
                for p in (participants or [])
                if isinstance(p, dict) and p.get("character_id")
            ],
            "recent_messages": list(recent_messages or [])[-16:],
        }

    return {
        "model": ARBITER_MODEL,
        "messages": [
            {"role": "system", "content": sys_prompt},
            {"role": "user", "content": json.dumps(user_obj, ensure_ascii=False)},
        ],
        "chat_template_kwargs": {"enable_thinking": False},
        "response_format": {"type": "json_object"},
        "temperature": 0.15,
        "max_tokens": 48,
        "stream": False,
    }


async def _score_single_participant_persona(
    *,
    participant: dict[str, Any],
    recent_messages: list[dict[str, Any]],
    current_scene: dict[str, Any] | None,
    participants: list[dict[str, Any]],
    phase: str,
    current_speaker_id: str = "",
    current_speaker_name: str = "",
    delivered_bubbles: list[str] | None = None,
    remaining_bubble_count: int = 0,
    latest_event: str = "character_turn",
    last_speaker_id: str = "",
    timeout_seconds: float = PERSONA_SCORE_TIMEOUT_SECONDS,
) -> dict[str, Any]:
    """Single-participant local 12B persona score call (0 points / free)."""
    cid = str(participant.get("character_id") or "").strip()
    payload = build_persona_score_payload(
        participant=participant,
        recent_messages=recent_messages,
        current_scene=current_scene,
        participants=participants,
        phase=phase,
        current_speaker_id=current_speaker_id,
        current_speaker_name=current_speaker_name,
        delivered_bubbles=delivered_bubbles,
        remaining_bubble_count=remaining_bubble_count,
        latest_event=latest_event,
        last_speaker_id=last_speaker_id,
    )
    resp = await asyncio.wait_for(_complete_arbiter(payload, timeout_seconds), timeout=timeout_seconds + 1.0)
    choice = (resp.get("choices") or [{}])[0]
    content = (choice.get("message") or {}).get("content") or ""
    return parse_persona_score_json(content, character_id=cid)


async def run_temp_group_bubble_score_check(
    *,
    recent_messages: list[Any],
    current_scene: dict[str, Any] | None,
    participants: list[dict[str, Any]],
    current_speaker_id: str,
    current_speaker_name: str,
    delivered_bubbles: list[str],
    remaining_bubble_count: int,
    main_character_id: str,
    main_name: str = "",
    username: str = "",
    db_path: Any = None,
    timeout_seconds: float = PERSONA_SCORE_TIMEOUT_SECONDS,
) -> dict[str, Any]:
    """Run parallel per-character persona-grounded 12B scoring after each emitted bubble."""
    clean_msgs = filter_non_thought_messages(
        recent_messages,
        main_character_id=main_character_id,
        main_name=main_name,
        limit=12,
    )
    scene_fields = {}
    if isinstance(current_scene, dict):
        fields = current_scene.get("fields")
        scene_fields = fields if isinstance(fields, dict) else current_scene

    enriched = await asyncio.to_thread(
        _resolve_participant_personas,
        participants,
        db_path=db_path,
        username=username,
    )
    if len(enriched) < 2:
        return {"scores": {}, "cut_in_hook": "", "failed_ids": [], "succeeded_count": 0}

    tasks = [
        _score_single_participant_persona(
            participant=p,
            recent_messages=clean_msgs,
            current_scene=scene_fields,
            participants=enriched,
            phase="mid_turn",
            current_speaker_id=current_speaker_id,
            current_speaker_name=current_speaker_name,
            delivered_bubbles=delivered_bubbles,
            remaining_bubble_count=remaining_bubble_count,
            timeout_seconds=timeout_seconds,
        )
        for p in enriched
    ]
    results = await asyncio.gather(*tasks, return_exceptions=True)

    scores: dict[str, dict[str, Any]] = {}
    failed_ids: list[str] = []
    succeeded_count = 0
    for p, res in zip(enriched, results):
        cid = p["character_id"]
        if isinstance(res, asyncio.CancelledError):
            raise res
        if isinstance(res, Exception) or not isinstance(res, dict) or not res.get("ok"):
            logger.warning(
                "[TempGroupBubbleScore] persona score failed cid=%s (%s); defaulting to 0",
                cid[:12],
                res if isinstance(res, Exception) else "parse_error",
            )
            failed_ids.append(cid)
            scores[cid] = {"score": 0, "reason": "", "hook": ""}
            continue
        succeeded_count += 1
        scores[cid] = {
            "score": max(0, min(10, int(res.get("score", 0)))),
            "reason": str(res.get("reason") or "").strip()[:120],
            "hook": str(res.get("hook") or "").strip()[:160],
        }

    return {
        "scores": scores,
        "cut_in_hook": "",
        "failed_ids": failed_ids,
        "succeeded_count": succeeded_count,
    }


def evaluate_bubble_score_decision(
    raw_decision: dict[str, Any] | None,
    *,
    participants: list[dict[str, Any]],
    current_speaker_id: str,
    silent_turns: dict[str, int] | None = None,
) -> dict[str, Any]:
    """Deterministic head-to-head per-bubble interruption gate (no -4 penalty on current speaker)."""
    raw = raw_decision if isinstance(raw_decision, dict) else {}
    cur_id = str(current_speaker_id or "").strip()
    valid_participants = [
        dict(p) for p in (participants or [])
        if isinstance(p, dict) and str(p.get("character_id") or "").strip()
    ]
    raw_scores_in = raw.get("scores") if isinstance(raw.get("scores"), dict) else {}
    succeeded_count = raw.get("succeeded_count")
    if not valid_participants or not cur_id or not raw_scores_in or (succeeded_count is not None and int(succeeded_count) <= 0):
        return {
            "should_interrupt": False,
            "interrupter_id": None,
            "interrupter_score": 0,
            "current_speaker_score": 0,
            "scores": {},
            "cut_in_hook": "",
        }

    clamped_scores: dict[str, int] = {}
    hooks_by_id: dict[str, str] = {}
    for p in valid_participants:
        cid = p["character_id"]
        entry = raw_scores_in.get(cid)
        if isinstance(entry, dict):
            score_val = entry.get("score", 0)
            hooks_by_id[cid] = str(entry.get("hook") or entry.get("cut_in_hook") or "").strip()[:240]
        elif entry is not None:
            score_val = entry
            hooks_by_id[cid] = ""
        else:
            score_val = 0
            hooks_by_id[cid] = ""
        try:
            clamped = max(0, min(10, int(round(float(score_val)))))
        except (TypeError, ValueError):
            clamped = 0
        clamped_scores[cid] = clamped

    current_score = clamped_scores.get(cur_id, 0)
    silent = silent_turns if isinstance(silent_turns, dict) else {}
    others = [p for p in valid_participants if p["character_id"] != cur_id]
    ranked = sorted(
        enumerate(others),
        key=lambda pair: (
            clamped_scores.get(pair[1]["character_id"], 0),
            int(silent.get(pair[1]["character_id"], 0) or 0),
            -pair[0],
        ),
        reverse=True,
    )
    best_other_id = ranked[0][1]["character_id"] if ranked else None
    best_other_score = clamped_scores.get(best_other_id, 0) if best_other_id else 0

    should_interrupt = bool(
        best_other_id
        and best_other_score >= MID_TURN_CUT_IN_MIN_SCORE
        and (
            (best_other_score - current_score) >= MID_TURN_CUT_IN_MIN_MARGIN
            or (best_other_score >= MID_TURN_CUT_IN_HIGH_SCORE and best_other_score > current_score)
        )
    )
    cut_in_hook = ""
    if should_interrupt and best_other_id:
        cut_in_hook = hooks_by_id.get(best_other_id) or str(raw.get("cut_in_hook") or "").strip()[:240]

    return {
        "should_interrupt": should_interrupt,
        "interrupter_id": best_other_id if should_interrupt else None,
        "interrupter_score": best_other_score if best_other_id else 0,
        "current_speaker_score": current_score,
        "scores": clamped_scores,
        "cut_in_hook": cut_in_hook,
    }


async def run_temp_group_arbiter(
    *,
    recent_messages: list[Any],
    current_scene: dict[str, Any] | None,
    participants: list[dict[str, Any]],
    latest_event: str,
    last_speaker_id: str,
    main_character_id: str,
    main_name: str = "",
    username: str = "",
    db_path: Any = None,
    timeout_seconds: float = ARBITER_TIMEOUT_SECONDS,
) -> dict[str, Any]:
    """Call local 12B group-state arbiter + parallel per-character persona scorers (0 points / free)."""
    clean_msgs = filter_non_thought_messages(
        recent_messages,
        main_character_id=main_character_id,
        main_name=main_name,
    )
    scene_fields = {}
    if isinstance(current_scene, dict):
        fields = current_scene.get("fields")
        scene_fields = fields if isinstance(fields, dict) else current_scene

    enriched = await asyncio.to_thread(
        _resolve_participant_personas,
        participants,
        db_path=db_path,
        username=username,
    )

    state_payload = build_arbiter_payload(
        recent_messages=clean_msgs,
        current_scene=scene_fields,
        participants=enriched,
        latest_event=latest_event,
        last_speaker_id=last_speaker_id,
    )

    async def _run_state_call() -> dict[str, Any]:
        resp = await asyncio.wait_for(_complete_arbiter(state_payload, timeout_seconds), timeout=timeout_seconds + 1.0)
        choice = (resp.get("choices") or [{}])[0]
        content = (choice.get("message") or {}).get("content") or ""
        return parse_arbiter_json(content)

    persona_tasks = [
        _score_single_participant_persona(
            participant=p,
            recent_messages=clean_msgs,
            current_scene=scene_fields,
            participants=enriched,
            phase="between_turns",
            latest_event=latest_event,
            last_speaker_id=last_speaker_id,
            timeout_seconds=min(timeout_seconds, PERSONA_SCORE_TIMEOUT_SECONDS),
        )
        for p in enriched
    ]

    gathered = await asyncio.gather(_run_state_call(), *persona_tasks, return_exceptions=True)

    state_res = gathered[0]
    if isinstance(state_res, asyncio.CancelledError):
        raise state_res
    if isinstance(state_res, Exception) or not isinstance(state_res, dict):
        logger.warning("[TempGroupArbiter] local 12B state arbiter failed (%s); falling back safely", state_res)
        decision = _default_raw_decision()
    else:
        decision = state_res

    merged_scores: dict[str, dict[str, Any]] = {}
    for p, p_res in zip(enriched, gathered[1:]):
        cid = p["character_id"]
        if isinstance(p_res, asyncio.CancelledError):
            raise p_res
        if isinstance(p_res, Exception) or not isinstance(p_res, dict) or not p_res.get("ok"):
            logger.warning(
                "[TempGroupArbiter] persona score failed cid=%s (%s); defaulting to 0",
                cid[:12],
                p_res if isinstance(p_res, Exception) else "parse_error",
            )
            merged_scores[cid] = {"score": 0, "reason": ""}
            continue
        merged_scores[cid] = {
            "score": max(0, min(10, int(p_res.get("score", 0)))),
            "reason": str(p_res.get("reason") or "").strip()[:160],
        }

    decision["scores"] = merged_scores
    return decision


def evaluate_arbiter_decision(
    raw_decision: dict[str, Any] | None,
    session: dict[str, Any],
    *,
    event_kind: str,
    primary_character_id: str,
) -> dict[str, Any]:
    """Deterministic Python post-processing for arbiter output."""
    raw = raw_decision if isinstance(raw_decision, dict) else _default_raw_decision()
    participants = [
        dict(p) for p in (session.get("participants") or [])
        if isinstance(p, dict) and str(p.get("character_id") or "").strip()
    ]
    valid_ids = [p["character_id"] for p in participants]
    valid_set = set(valid_ids)
    primary_id = str(primary_character_id or session.get("character_id") or "").strip()

    is_user_event = str(event_kind or "").strip() == "user_message"
    scene_changed = bool(raw.get("scene_changed", False)) if is_user_event else False
    dissolve = bool(raw.get("dissolve", False))
    dissolve_reason = str(raw.get("dissolve_reason") or "").strip()
    pause_for_user = bool(raw.get("pause_for_user", False))

    leaving_ids: list[str] = []
    for cid in raw.get("leaving_character_ids") or []:
        cid = str(cid or "").strip()
        if cid in valid_set and cid not in leaving_ids:
            leaving_ids.append(cid)

    not_following_ids: list[str] = []
    if scene_changed:
        for cid in raw.get("not_following_character_ids") or []:
            cid = str(cid or "").strip()
            if cid in valid_set and cid not in not_following_ids:
                not_following_ids.append(cid)

    departing_ids: list[str] = []
    for cid in (*leaving_ids, *not_following_ids):
        if cid not in departing_ids:
            departing_ids.append(cid)

    remaining = [p for p in participants if p["character_id"] not in departing_ids]
    primary_remains = any(p["character_id"] == primary_id for p in remaining)
    auto_dissolved = (not dissolve) and (len(remaining) <= 1 or not primary_remains)
    dissolved = bool(dissolve or auto_dissolved)

    last_speaker_id = str(session.get("last_speaker_id") or "").strip()
    consecutive_speaker_id = str(session.get("consecutive_speaker_id") or "").strip()
    consecutive_turns = max(0, int(session.get("consecutive_turns") or 0))
    silent_turns = session.get("silent_turns") if isinstance(session.get("silent_turns"), dict) else {}
    auto_continue_count = max(0, int(session.get("auto_continue_count") or 0))
    max_auto_continue = max(1, int(session.get("max_auto_continue") or DEFAULT_MAX_AUTO_CONTINUE))
    cap_reached = (not is_user_event) and (auto_continue_count >= max_auto_continue)

    raw_scores_in = raw.get("scores") if isinstance(raw.get("scores"), dict) else {}
    raw_scores: dict[str, int] = {}
    adjusted_scores: dict[str, int] = {}

    for p in remaining:
        cid = p["character_id"]
        entry = raw_scores_in.get(cid)
        if isinstance(entry, dict):
            score_val = entry.get("score", 0)
        elif entry is not None:
            score_val = entry
        else:
            score_val = 0
        try:
            clamped = max(0, min(10, int(round(float(score_val)))))
        except (TypeError, ValueError):
            clamped = 0
        raw_scores[cid] = clamped

        adj = clamped
        if cid == consecutive_speaker_id and consecutive_turns >= 2:
            adj -= CONSECUTIVE_REPEAT_PENALTY
        elif cid == last_speaker_id:
            adj -= IMMEDIATE_REPEAT_PENALTY
        if int(silent_turns.get(cid, 0) or 0) >= SILENT_FRESHNESS_MIN_TURNS:
            adj += SILENT_FRESHNESS_BONUS
        adj = max(0, min(10, adj))
        adjusted_scores[cid] = adj

    ranked = sorted(
        enumerate(remaining),
        key=lambda pair: (
            adjusted_scores.get(pair[1]["character_id"], 0),
            int(silent_turns.get(pair[1]["character_id"], 0) or 0),
            0 if pair[1]["character_id"] == last_speaker_id else 1,
            -pair[0],
        ),
        reverse=True,
    )
    best_cid = ranked[0][1]["character_id"] if ranked else None
    best_score = adjusted_scores.get(best_cid, 0) if best_cid else 0

    effective_pause = bool(
        pause_for_user
        and (
            is_user_event
            or best_cid is None
            or best_cid == last_speaker_id
            or best_score < PAUSE_OVERRIDE_MIN_SCORE
        )
    )
    if dissolved or effective_pause or cap_reached or best_cid is None or best_score < SPEAKING_SCORE_THRESHOLD:
        selected_speaker_id = None
        should_auto_continue = False
    else:
        selected_speaker_id = best_cid
        should_auto_continue = True

    return {
        "scene_changed": scene_changed,
        "dissolve": dissolve,
        "auto_dissolved": auto_dissolved,
        "dissolved": dissolved,
        "dissolve_reason": dissolve_reason,
        "leaving_ids": leaving_ids,
        "not_following_ids": not_following_ids,
        "departing_ids": departing_ids,
        "remaining_participants": remaining,
        "raw_scores": raw_scores,
        "adjusted_scores": adjusted_scores,
        "pause_for_user": pause_for_user,
        "cap_reached": cap_reached,
        "selected_speaker_id": selected_speaker_id,
        "best_score": best_score,
        "should_auto_continue": should_auto_continue,
    }
