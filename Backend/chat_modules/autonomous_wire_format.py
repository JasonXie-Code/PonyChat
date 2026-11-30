"""Lossless transport compaction; never change source state or reply prose."""
from __future__ import annotations
from .Prompts import AUTONOMOUS_WIRE_FORMAT_TEXT

from datetime import datetime, timezone


_EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)


def _matches_millisecond_timestamp(timestamp, recorded_at):
    if type(timestamp) is not int or timestamp < 100_000_000_000:
        return False
    try:
        instant = datetime.fromisoformat(recorded_at.replace('Z', '+00:00'))
        if instant.tzinfo is None:
            return False
        delta = instant.astimezone(timezone.utc) - _EPOCH
        micros = (delta.days * 86400 + delta.seconds) * 1000000 + delta.microseconds
        return micros == timestamp * 1000
    except (TypeError, ValueError, AttributeError, OverflowError):
        return False


def normalize_used_facts(facts):
    """Accept only the known legacy type/content record, retaining its text exactly.

    AGENT_RUN_RESPONSE retains the original model response for auditing; this
    conversion affects only the validated delivery envelope, not that raw log.
    """
    if not isinstance(facts, list):
        raise ValueError(AUTONOMOUS_WIRE_FORMAT_TEXT['used_facts_type'])
    result = []
    for fact in facts:
        if isinstance(fact, str):
            result.append(fact)
        elif (isinstance(fact, dict) and set(fact) == {"type", "content"}
              and isinstance(fact["type"], str) and fact["type"].strip()
              and isinstance(fact["content"], str) and fact["content"].strip()):
            result.append(fact["content"])
        else:
            raise ValueError(AUTONOMOUS_WIRE_FORMAT_TEXT['used_facts_type'])
    return result


def compact_task_data(data):
    """Compact an already isolated prompt object; retain ambiguous duplicates.

    Put the ISO timestamp on its message when the two timestamps agree
    precisely. Keep unmatched metadata, including timestamps returned by tools.
    Backend messages and source validation continue to use the original data.
    """
    times = data.get("source_message_times")
    if isinstance(times, dict):
        rows_by_id = {}
        for key in ("recent_raw_messages", "current_user_batch", "same_turn_dialogue_context",
                    "supplemental_user_messages", "latest_user_message"):
            rows = data.get(key)
            if isinstance(rows, dict):
                rows = [rows]
            if isinstance(rows, list):
                for row in rows:
                    if isinstance(row, dict) and isinstance(row.get("message_id"), str):
                        rows_by_id.setdefault(row["message_id"], []).append(row)
        inlined = False
        for mid, rows in rows_by_id.items():
            meta = times.get(mid)
            if not isinstance(meta, dict) or set(meta) != {"occurred_at"}:
                continue
            recorded_at = meta["occurred_at"]
            if any(not _matches_millisecond_timestamp(row.get("timestamp"), recorded_at) for row in rows):
                continue
            for row in rows:
                row.pop("timestamp", None)
                row["recorded_at"] = recorded_at
            del times[mid]
            inlined = True
        if inlined:
            if not times:
                del data["source_message_times"]
            data["message_time_reference"] = AUTONOMOUS_WIRE_FORMAT_TEXT['data_message_time_reference_1']

    state = data.get("relationship_state")
    if isinstance(state, dict) and state:
        keys = ("relationship_stage", "character_intimacy_style", "requested_escalation", "user_pressure_level")
        for name in ("relationship_context", "relationship_execution_contract"):
            obj = data.get(name)
            if not isinstance(obj, dict) or "relationship_state_ref" in obj:
                continue
            # All four must agree. Partial or contradictory evidence stays intact.
            if all(k in state and k in obj and type(obj[k]) is type(state[k]) and obj[k] == state[k] for k in keys):
                for key in keys:
                    del obj[key]
                obj["relationship_state_ref"] = "relationship_state"
    return data
