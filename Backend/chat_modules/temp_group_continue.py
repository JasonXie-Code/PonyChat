"""SSE orchestration and live-turn superseding for POST /api/chat/group-continue."""
from __future__ import annotations

import asyncio
from contextlib import closing
import json
import logging
from pathlib import Path
import sqlite3
import time
import uuid
from typing import Any, Optional

from fastapi import HTTPException
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel

from .live_turn import LiveTurn, registry as live_turn_registry
from .state import begin_generation, clear_generation_cancelled, is_generation_current, mark_generation_cancelled
from .temp_group_arbiter import (
    count_spoken_bubbles,
    evaluate_arbiter_decision,
    evaluate_bubble_score_decision,
    is_bubble_eligible_for_mid_turn_cut_in,
    run_temp_group_arbiter,
    run_temp_group_bubble_score_check,
)
from .temp_group_session import (
    TEMP_GROUP_AUTO_CONTINUE_ENABLED,
    build_temp_group_state_event,
    clear_pending_interrupter,
    consume_pending_interrupter,
    dissolve_temp_group,
    dissolved_notice_event,
    get_temp_group_session,
    inactive_wire_state,
    leave_notice_event,
    record_speaker_turn,
    remove_participants,
    reset_auto_continue_count,
    resolve_db_path,
    to_wire_state,
)

logger = logging.getLogger(__name__)


class GroupContinueRequest(BaseModel):
    character_id: str
    conversation_id: str
    client_id: str = "android"
    last_message_id: Optional[str] = None
    mode: str = "normal"
    reentered: bool = False


class TempGroupContinueTurn(LiveTurn):
    """Live-turn owner for an in-flight group-continue turn; immediately superseded by user input."""

    is_temp_group_continue = True

    def __init__(self, request, client_id: str):
        super().__init__(request, client_id)
        self.accepting = False
        self.delivery_owner_only = True
        self.superseded = False
        self.stop_requested = False
        self.delivery_session: Any = None
        self.generation_task: asyncio.Task | None = None
        self.username = str(getattr(request, "username", "") or "")
        self.character_id = str(getattr(request, "character_id", "") or "")

    def supersede_for_user_interjection(self, *, stop_requested: bool = False) -> None:
        self.superseded = True
        if stop_requested:
            self.stop_requested = True
        with self.guard:
            self.accepting = False
            self.routing_waiting = True
        if self.delivery_session is not None:
            try:
                self.delivery_session.cancelled = True
            except Exception:
                pass
        if self.username and self.character_id:
            try:
                mark_generation_cancelled(self.username, self.character_id, self.client_id)
            except Exception:
                pass
        if self.generation_task is not None and not self.generation_task.done() and not self.generation_task.cancelling():
            self.generation_task.cancel()
        try:
            key = (self.username, self.character_id)
            reg = live_turn_registry()
            if reg.get(key) is self:
                reg.pop(key, None)
        except Exception:
            pass


def supersede_active_temp_group_continue(
    username: str,
    character_id: str,
    *,
    stop_requested: bool = False,
) -> TempGroupContinueTurn | None:
    """Cancel and detach any in-flight group-continue turn for (username, character_id)."""
    if not username or not character_id:
        return None
    try:
        existing = live_turn_registry().get((username, character_id))
    except RuntimeError:
        return None
    if getattr(existing, "is_temp_group_continue", False):
        existing.supersede_for_user_interjection(stop_requested=stop_requested)
        return existing
    return None


async def handle_temp_group_stop(
    username: str,
    character_id: str,
    conversation_id: str,
    *,
    db_path: Any = None,
) -> dict[str, Any]:
    """Dissolve temp group in SQLite FIRST, then immediately cancel any in-flight continue turn."""
    raw_cid = str(character_id or "").strip()
    resolved_cid = raw_cid
    conv_id = str(conversation_id or "").strip()
    try:
        from ..db import get_database
        import aiosqlite

        db = get_database()
        await db.init()
        async with aiosqlite.connect(db.db_path) as conn:
            uid = await db._get_user_id(conn, username)
            alias_resolved = await db.resolve_character_id_alias(conn, uid, raw_cid)
            if alias_resolved:
                resolved_cid = str(alias_resolved).strip() or raw_cid
    except Exception:
        pass

    target_db = resolve_db_path(db_path)
    candidate_cids = [resolved_cid]
    if raw_cid and raw_cid not in candidate_cids:
        candidate_cids.append(raw_cid)

    # 1. Persist active=0 BEFORE cancelling in-flight tasks so no cleanup handler can write active=1.
    primary_session = None
    for cid in candidate_cids:
        dissolved = await asyncio.to_thread(
            dissolve_temp_group,
            target_db,
            username,
            cid,
            conv_id,
        )
        if primary_session is None and dissolved is not None:
            primary_session = dissolved

    # 2. Immediately supersede & cancel any in-flight group-continue turn (and its delivery_session).
    for cid in candidate_cids:
        supersede_active_temp_group_continue(username, cid, stop_requested=True)

    if primary_session is None:
        return inactive_wire_state()
    return to_wire_state(primary_session, should_auto_continue=False)


def _sse_packet(event: dict[str, Any]) -> str:
    return "data: " + json.dumps(event, ensure_ascii=False) + "\n\n"


def _simple_stream_response(events: list[dict[str, Any]], *, use_json_protocol: bool):
    final_events = list(events)
    if not final_events or final_events[-1].get("type") != "done":
        final_events.append({"type": "done"})
    if use_json_protocol:
        return JSONResponse({
            "protocol": "ponychat_chat_v1",
            "mode": "normal",
            "events": final_events,
        })

    async def _lines():
        for evt in final_events:
            yield _sse_packet(evt)
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        _lines(),
        media_type="text/event-stream",
        headers={"X-Accel-Buffering": "no", "Cache-Control": "no-cache"},
    )


def _has_newer_visible_user_message(raw_messages: list[dict[str, Any]], last_message_id: str | None) -> bool:
    anchor = str(last_message_id or "").strip()
    if not anchor or not raw_messages:
        return False
    anchor_idx = -1
    for idx, msg in enumerate(raw_messages):
        if str(msg.get("message_id") or "").strip() == anchor:
            anchor_idx = idx
    if anchor_idx < 0:
        return False
    for msg in raw_messages[anchor_idx + 1:]:
        if msg.get("isHidden") or msg.get("is_hidden"):
            continue
        if str(msg.get("role") or "").strip().lower() == "user":
            return True
    return False


async def _load_conversation_raw_messages(
    username: str,
    character_id: str,
    conversation_id: str,
) -> list[dict[str, Any]]:
    from ..db import get_database
    from ..db.conversations_dao import ConversationsDAO

    db = get_database()
    await db.init()
    convs = await ConversationsDAO(db).load_conversations(username, character_id)
    for conv in convs or []:
        if str(conv.get("id") or "") == str(conversation_id):
            return list(conv.get("messages") or [])
    return []


def _read_current_scene_safe(
    db_path: str,
    username: str,
    character_id: str,
    conversation_id: str,
) -> dict[str, Any]:
    try:
        from .autonomous_scene_state import read_scene_for_user
        scene = read_scene_for_user(db_path, username, character_id, conversation_id)
        return scene if isinstance(scene, dict) else {}
    except Exception:
        return {}


def _extract_event_message_id(event: dict[str, Any]) -> str:
    if not isinstance(event, dict):
        return ""
    return str(event.get("id") or event.get("message_id") or "").strip()


def _delete_undelivered_messages_sync(
    db_path: str,
    conversation_id: str,
    undelivered_ids: list[str],
) -> None:
    if not db_path or not conversation_id or not undelivered_ids:
        return
    if not Path(db_path).is_file():
        return
    clean_ids = [str(mid or "").strip() for mid in undelivered_ids if str(mid or "").strip()]
    if not clean_ids:
        return
    undelivered_set = set(clean_ids)
    with closing(sqlite3.connect(db_path, timeout=2.0)) as conn, conn:
        for mid in clean_ids:
            conn.execute(
                "DELETE FROM messages WHERE conversation_id = ? AND (message_id = ? OR id = ?)",
                (str(conversation_id), mid, mid),
            )
            for aux_table in ("message_attachments", "message_voice_states"):
                try:
                    conn.execute(
                        f"DELETE FROM {aux_table} WHERE conversation_id = ? AND message_id = ?",
                        (str(conversation_id), mid),
                    )
                except sqlite3.OperationalError:
                    pass
        try:
            has_jobs = conn.execute(
                "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'normal_post_reply_jobs' LIMIT 1"
            ).fetchone()
            if has_jobs:
                rows = conn.execute(
                    "SELECT id, payload FROM normal_post_reply_jobs "
                    "WHERE conversation_id = ? AND status = 'waiting_delivery'",
                    (str(conversation_id),),
                ).fetchall()
                for job_id, raw_payload in rows:
                    try:
                        payload = json.loads(raw_payload or "{}")
                    except Exception:
                        continue
                    if not isinstance(payload, dict):
                        continue
                    reply_ids = list(payload.get("reply_ids") or [])
                    if not any(mid in undelivered_set for mid in reply_ids):
                        continue
                    kept_reply_ids = [mid for mid in reply_ids if mid not in undelivered_set]
                    payload["reply_ids"] = kept_reply_ids
                    payload["bubble_count"] = len(kept_reply_ids)
                    evidence = payload.get("evidence")
                    if isinstance(evidence, dict):
                        for mid in undelivered_set:
                            evidence.pop(mid, None)
                    conn.execute(
                        "UPDATE normal_post_reply_jobs SET payload = ? WHERE id = ?",
                        (json.dumps(payload, ensure_ascii=False), job_id),
                    )
        except Exception as job_err:
            logger.debug("[TempGroupCutIn] prune post_reply_job skipped: %s", job_err)


async def discard_interrupted_undelivered_bubbles(
    delivery_session: Any,
    undelivered_ids: list[str],
    *,
    db_path: Any,
    conversation_id: str,
) -> None:
    """Drop undelivered bubbles from delivery_session and SQLite so only delivered bubbles persist."""
    clean_ids = [str(mid or "").strip() for mid in (undelivered_ids or []) if str(mid or "").strip()]
    if not clean_ids:
        return
    undelivered_set = set(clean_ids)
    resolved_db = resolve_db_path(db_path)
    if delivery_session is not None:
        pending_map = getattr(delivery_session, "pending", None)
        sources_map = getattr(delivery_session, "sources", None)
        for mid in clean_ids:
            if isinstance(pending_map, dict):
                item = pending_map.pop(mid, None)
                if item is not None and not resolved_db:
                    resolved_db = str(getattr(item, "db_path", "") or "")
            if isinstance(sources_map, dict):
                src = sources_map.pop(mid, None)
                if src is not None:
                    deferred = getattr(src, "_deferred_chat_complete_payloads", None)
                    if isinstance(deferred, list):
                        src._deferred_chat_complete_payloads = [
                            p for p in deferred if str((p or {}).get("message_id") or "") not in undelivered_set
                        ]
    if resolved_db and conversation_id:
        await asyncio.to_thread(
            _delete_undelivered_messages_sync,
            resolved_db,
            str(conversation_id),
            clean_ids,
        )


def filter_save_status_for_delivered(
    save_evt: dict[str, Any],
    undelivered_ids: list[str],
) -> dict[str, Any]:
    """Return a copy of save_status containing only delivered bubble IDs/metadata."""
    undelivered_set = {str(mid or "").strip() for mid in (undelivered_ids or []) if str(mid or "").strip()}
    if not undelivered_set or not isinstance(save_evt, dict):
        return dict(save_evt or {})
    out = dict(save_evt)
    if isinstance(out.get("assistant_message_ids"), list):
        kept_ids = [mid for mid in out["assistant_message_ids"] if str(mid or "").strip() not in undelivered_set]
        out["assistant_message_ids"] = kept_ids
        if kept_ids:
            out["assistant_message_id"] = kept_ids[-1]
        else:
            out.pop("assistant_message_id", None)
    elif str(out.get("assistant_message_id") or "").strip() in undelivered_set:
        out.pop("assistant_message_id", None)
    if isinstance(out.get("assistant_messages"), list):
        out["assistant_messages"] = [
            m for m in out["assistant_messages"]
            if str((m or {}).get("message_id") or "").strip() not in undelivered_set
        ]
    if isinstance(out.get("assistant_assets"), list):
        out["assistant_assets"] = [
            m for m in out["assistant_assets"]
            if str((m or {}).get("message_id") or "").strip() not in undelivered_set
        ]
    return out


async def _await_task_with_cancel_guard(
    task: asyncio.Task,
    is_current,
    *,
    poll_interval: float = 0.1,
):
    """Await a background task while polling is_current() so user interjection cancels promptly."""
    while not task.done():
        if not is_current():
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)
            raise asyncio.CancelledError("superseded_by_new_user_message")
        done, _ = await asyncio.wait({task}, timeout=poll_interval)
        if done:
            break
    if not is_current():
        raise asyncio.CancelledError("superseded_by_new_user_message")
    return task.result()


async def evaluate_mid_turn_cut_in_after_bubble(
    *,
    recent_messages: list[Any],
    current_scene: dict[str, Any] | None,
    session: dict[str, Any],
    current_speaker_id: str,
    current_speaker_name: str,
    delivered_bubbles: list[str],
    remaining_bubble_count: int,
    main_character_id: str,
    main_name: str = "",
    username: str = "",
    db_path: Any = None,
) -> dict[str, Any] | None:
    """Run per-bubble parallel persona competition; return pending_interrupter dict if cut-in triggers."""
    participants = [
        dict(p) for p in ((session or {}).get("participants") or [])
        if isinstance(p, dict) and str(p.get("character_id") or "").strip()
    ]
    if len(participants) < 2 or remaining_bubble_count <= 0 or not current_speaker_id:
        return None
    if (
        not delivered_bubbles
        or count_spoken_bubbles(delivered_bubbles) <= 0
        or not is_bubble_eligible_for_mid_turn_cut_in(delivered_bubbles[-1])
    ):
        return None
    raw_bubble = await run_temp_group_bubble_score_check(
        recent_messages=recent_messages,
        current_scene=current_scene,
        participants=participants,
        current_speaker_id=current_speaker_id,
        current_speaker_name=current_speaker_name,
        delivered_bubbles=delivered_bubbles,
        remaining_bubble_count=remaining_bubble_count,
        main_character_id=main_character_id,
        main_name=main_name,
        username=username,
        db_path=db_path,
    )
    decision = evaluate_bubble_score_decision(
        raw_bubble,
        participants=participants,
        current_speaker_id=current_speaker_id,
        silent_turns=(session or {}).get("silent_turns"),
    )
    if not decision.get("should_interrupt") or not decision.get("interrupter_id"):
        return None
    logger.info(
        "[TempGroupCutIn] mid-turn interrupt triggered speaker=%s(%s) -> interrupter=%s(%s) delivered=%d dropped=%d hook=%s",
        current_speaker_id[:12],
        decision.get("current_speaker_score"),
        str(decision.get("interrupter_id") or "")[:12],
        decision.get("interrupter_score"),
        len(delivered_bubbles),
        remaining_bubble_count,
        str(decision.get("cut_in_hook") or "")[:60],
    )
    return {
        "speaker_id": str(decision["interrupter_id"]),
        "interrupted_speaker_id": str(current_speaker_id),
        "interrupted_speaker_name": str(current_speaker_name or current_speaker_id),
        "cut_in_hook": str(decision.get("cut_in_hook") or ""),
        "scores": dict(decision.get("scores") or {}),
    }


def _raw_messages_to_chat_messages(raw_messages: list[dict[str, Any]]) -> list[Any]:
    from ..utils import ChatMessage

    out: list[ChatMessage] = []
    for raw in raw_messages or []:
        if not isinstance(raw, dict):
            continue
        role = str(raw.get("role") or "").strip()
        if role not in {"user", "assistant", "system"}:
            continue
        try:
            payload: dict[str, Any] = {
                "role": role,
                "content": str(raw.get("content") or ""),
                "timestamp": raw.get("timestamp"),
                "message_id": raw.get("message_id"),
                "sequence_number": raw.get("sequence_number"),
                "isHidden": bool(raw.get("isHidden") or raw.get("is_hidden")),
                "speaker_character_id": raw.get("speaker_character_id") or raw.get("speakerCharacterId"),
                "speaker_name": raw.get("speaker_name") or raw.get("speakerName"),
                "speaker_avatar": raw.get("speaker_avatar") or raw.get("speakerAvatar"),
                "system_instruction": raw.get("system_instruction"),
            }
            out.append(ChatMessage.model_validate(payload))
        except Exception:
            continue
    return out


async def handle_temp_group_continue_request(
    body: GroupContinueRequest,
    x_client_id: Optional[str],
    x_chat_auth: Optional[str],
    active_model: dict,
    *,
    use_json_protocol: bool = False,
):
    from ..routes.auth import auth_token_verify
    from ..db import get_database, get_membership_dao
    from ..websocket import generation_locker, manager
    from ..utils import ChatRequest
    from .autonomous_scene_state import read_scene_for_user
    from .service import _iter_chat_response_events, handle_chat_request
    import aiosqlite

    username = await auth_token_verify((x_chat_auth or "").strip())
    if not username:
        raise HTTPException(
            status_code=401,
            detail={"status": "error", "error": "auth_expired", "message": "unauthorized"},
        )

    character_id = str(body.character_id or "").strip()
    conversation_id = str(body.conversation_id or "").strip()
    client_id = str(x_client_id or body.client_id or "android").strip() or "android"

    # Resolve character_id alias cleanly just like /api/chat.
    try:
        db = get_database()
        await db.init()
        async with aiosqlite.connect(db.db_path) as conn:
            uid = await db._get_user_id(conn, username)
            resolved = await db.resolve_character_id_alias(conn, uid, character_id)
            if resolved:
                character_id = resolved
    except Exception:
        pass

    db_path = resolve_db_path()
    if not TEMP_GROUP_AUTO_CONTINUE_ENABLED or (body.mode or "normal") != "normal" or not character_id or not conversation_id:
        return _simple_stream_response(
            [build_temp_group_state_event(inactive_wire_state(), should_auto_continue=False)],
            use_json_protocol=use_json_protocol,
        )

    session = await asyncio.to_thread(get_temp_group_session, db_path, username, character_id, conversation_id)
    if not session or not session.get("active") or len(session.get("participants") or []) < 2:
        return _simple_stream_response(
            [build_temp_group_state_event(inactive_wire_state(), should_auto_continue=False)],
            use_json_protocol=use_json_protocol,
        )

    if body.reentered:
        session = await asyncio.to_thread(
            reset_auto_continue_count, db_path, username, character_id, conversation_id,
        ) or session

    # If a user turn is already active for this (username, character_id), back off cleanly.
    key = (username, character_id)
    existing_turn = live_turn_registry().get(key)
    if existing_turn is not None:
        if getattr(existing_turn, "is_temp_group_continue", False):
            # Another continue turn is already running; do not double-generate.
            return _simple_stream_response(
                [{"type": "cancelled", "reason": "group_continue_already_running"}],
                use_json_protocol=use_json_protocol,
            )
        return _simple_stream_response(
            [{"type": "cancelled", "reason": "superseded_by_new_user_message"}],
            use_json_protocol=use_json_protocol,
        )

    seed_req = ChatRequest(
        username=username,
        character_id=character_id,
        conversation_id=conversation_id,
        mode="normal",
        messages=[],
    )
    continue_turn = TempGroupContinueTurn(seed_req, client_id)
    live_turn_registry()[key] = continue_turn

    lock_acquired = False
    try:
        lock_acquired, _holder = await generation_locker.try_acquire(
            username, character_id, client_id, is_galgame=False,
        )
    except Exception:
        lock_acquired = False
    if not lock_acquired:
        if live_turn_registry().get(key) is continue_turn:
            live_turn_registry().pop(key, None)
        continue_turn.done.set()
        return _simple_stream_response(
            [{"type": "cancelled", "reason": "generation_locked"}],
            use_json_protocol=use_json_protocol,
        )

    clear_generation_cancelled(username, character_id, client_id)
    gen_token = begin_generation(username, character_id, client_id)

    def _is_still_current() -> bool:
        if continue_turn.superseded:
            return False
        return is_generation_current(username, character_id, client_id, gen_token)

    async def _release_resources() -> None:
        try:
            if live_turn_registry().get(key) is continue_turn:
                live_turn_registry().pop(key, None)
        finally:
            if lock_acquired:
                try:
                    await generation_locker.release(username, character_id, client_id)
                    await manager.broadcast_to_user(username, {
                        "type": "GENERATION_LOCK",
                        "status": "unlocked",
                        "character_id": character_id,
                        "conversation_id": conversation_id,
                        "source": client_id,
                    })
                except Exception:
                    pass
            continue_turn.done.set()

    async def _run_events():
        from .normal_delivery import DeliveryCancelled, NormalDeliverySession
        from .service import _annotate_normal_message_event_delay, _normal_message_event_delay_seconds

        delivery_session: NormalDeliverySession | None = None
        saw_cancelled = False
        saw_error = False
        saw_quota = False
        saw_no_reply = False
        selected_speaker_id: str | None = None
        visible_count = 0
        turn_recorded = False

        async def _record_cancelled_visible_turn() -> None:
            nonlocal turn_recorded
            if turn_recorded or continue_turn.stop_requested or visible_count <= 0 or not selected_speaker_id:
                return
            turn_recorded = True
            try:
                await asyncio.shield(
                    asyncio.to_thread(
                        record_speaker_turn,
                        db_path, username, character_id, conversation_id,
                        selected_speaker_id,
                        increment_auto_continue=True,
                        pending_interrupter=None,
                    )
                )
            except BaseException as rec_err:
                logger.debug("[TempGroupContinue] cancelled-turn record failed: %s", rec_err)

        try:
            # 0. Re-check session active after registering continue_turn & acquiring lock (closes stop race window).
            fresh_session = await asyncio.to_thread(
                get_temp_group_session, db_path, username, character_id, conversation_id,
            )
            if not fresh_session or not fresh_session.get("active") or len(fresh_session.get("participants") or []) < 2:
                yield build_temp_group_state_event(inactive_wire_state(), should_auto_continue=False)
                yield {"type": "done"}
                return
            current_session = fresh_session

            # 1. Safety cap check before any model work.
            if int(current_session.get("auto_continue_count") or 0) >= int(current_session.get("max_auto_continue") or 10):
                yield build_temp_group_state_event(current_session, should_auto_continue=False)
                yield {"type": "done"}
                return

            # 2. Load DB history & check staleness against last_message_id.
            raw_messages = await _load_conversation_raw_messages(username, character_id, conversation_id)
            if not _is_still_current() or _has_newer_visible_user_message(raw_messages, body.last_message_id):
                yield {"type": "cancelled", "reason": "superseded_by_new_user_message"}
                yield {"type": "done"}
                return

            current_scene = await asyncio.to_thread(
                _read_current_scene_safe, db_path, username, character_id, conversation_id,
            )
            primary_name = next(
                (p["name"] for p in current_session["participants"] if p.get("is_primary") or p["character_id"] == character_id),
                character_id,
            )

            selected_speaker_id = None
            cut_in_context: dict[str, Any] | None = None

            # 3. Check pending_interrupter FIRST: if a mid-turn per-bubble cut-in already
            # selected the next speaker, consume it immediately and skip the redundant turn-start arbiter!
            pending_candidate = current_session.get("pending_interrupter")
            participant_ids = {p["character_id"] for p in (current_session.get("participants") or [])}
            if (
                isinstance(pending_candidate, dict)
                and str(pending_candidate.get("speaker_id") or "").strip() in participant_ids
            ):
                updated_sess, consumed_pending = await asyncio.to_thread(
                    consume_pending_interrupter,
                    db_path, username, character_id, conversation_id,
                )
                if updated_sess is not None:
                    current_session = updated_sess
                if isinstance(consumed_pending, dict) and str(consumed_pending.get("speaker_id") or "").strip():
                    selected_speaker_id = str(consumed_pending["speaker_id"]).strip()
                    cut_in_context = consumed_pending
                    logger.info(
                        "[TempGroupContinue] consuming pending_interrupter speaker=%s interrupted=%s (skipping turn-start arbiter)",
                        selected_speaker_id[:12],
                        str(consumed_pending.get("interrupted_speaker_id") or "")[:12],
                    )

            if not selected_speaker_id:
                # 3b. Local 12B arbiter + parallel persona scorers (0 points / free), cancellable on user interjection.
                arbiter_task = asyncio.create_task(
                    run_temp_group_arbiter(
                        recent_messages=raw_messages,
                        current_scene=current_scene,
                        participants=current_session["participants"],
                        latest_event="character_turn",
                        last_speaker_id=current_session.get("last_speaker_id") or "",
                        main_character_id=character_id,
                        main_name=primary_name,
                        username=username,
                        db_path=db_path,
                    )
                )
                continue_turn.generation_task = arbiter_task
                try:
                    raw_decision = await arbiter_task
                except asyncio.CancelledError:
                    yield {"type": "cancelled", "reason": "superseded_by_new_user_message"}
                    yield {"type": "done"}
                    return
                finally:
                    continue_turn.generation_task = None

                if not _is_still_current():
                    yield {"type": "cancelled", "reason": "superseded_by_new_user_message"}
                    yield {"type": "done"}
                    return

                decision = evaluate_arbiter_decision(
                    raw_decision,
                    current_session,
                    event_kind="character_turn",
                    primary_character_id=character_id,
                )

                # 4. Handle character departures.
                if decision["departing_ids"]:
                    current_session, removed, auto_dissolved = await asyncio.to_thread(
                        remove_participants,
                        db_path, username, character_id, conversation_id,
                        decision["departing_ids"],
                    )
                    for participant in removed:
                        yield leave_notice_event(participant.get("name") or participant.get("character_id") or "")
                    if auto_dissolved:
                        yield dissolved_notice_event()
                        yield build_temp_group_state_event(current_session, should_auto_continue=False)
                        yield {"type": "done"}
                        return

                # 5. Handle explicit dissolve.
                if decision["dissolved"]:
                    current_session = await asyncio.to_thread(
                        dissolve_temp_group, db_path, username, character_id, conversation_id,
                    )
                    yield dissolved_notice_event()
                    yield build_temp_group_state_event(current_session, should_auto_continue=False)
                    yield {"type": "done"}
                    return

                # 6. Handle pause / below threshold / cap reached.
                selected_speaker_id = decision["selected_speaker_id"]
                if not selected_speaker_id:
                    yield build_temp_group_state_event(current_session, should_auto_continue=False)
                    yield {"type": "done"}
                    return

            # 7. Check user daily quota before calling main chat LLM (arbiter itself is 0 points).
            try:
                quota = await get_membership_dao().check_daily_quota(username)
                if not quota.get("allowed", True):
                    yield {
                        "type": "quota_exceeded",
                        "message": str(quota.get("reason") or "quota_exceeded"),
                    }
                    yield build_temp_group_state_event(current_session, should_auto_continue=False)
                    yield {"type": "done"}
                    return
            except Exception as quota_err:
                logger.debug("[TempGroupContinue] quota check skipped: %s", quota_err)

            if not _is_still_current():
                yield {"type": "cancelled", "reason": "superseded_by_new_user_message"}
                yield {"type": "done"}
                return

            # 8. Build normal child ChatRequest for the winning speaker (NO fake user bubble!).
            delivery_session = NormalDeliverySession()
            continue_turn.delivery_session = delivery_session
            chat_messages = _raw_messages_to_chat_messages(raw_messages)
            child_req = ChatRequest(
                username=username,
                character_id=character_id,
                conversation_id=conversation_id,
                mode="normal",
                messages=chat_messages,
                reply_character_id=selected_speaker_id,
                client_id=client_id,
            )
            child_req._normal_multi_speaker_child = True
            child_req._normal_auto_handoff = True
            child_req._normal_temp_group_auto_continue = True
            child_req._normal_temp_group_bypass_mention_check = True
            child_req._temp_group_active_for_turn = True
            child_req._normal_persist_append_only = True
            child_req._normal_enable_stage3_handoff_events = False
            child_req._normal_suppress_generation_lock_release = True
            child_req._normal_accepted_already_streamed = True
            child_req._generation_token = gen_token
            child_req._temp_group_continue_turn = continue_turn
            child_req._temp_group_participants = list(current_session.get("participants") or [])
            child_req._temp_group_last_speaker_id = str(current_session.get("last_speaker_id") or "")
            child_req._normal_accepted_job_id = continue_turn.job_id
            child_req._normal_delivery_session = delivery_session
            child_req._normal_delivery_managed_by_parent = True
            child_req._autonomous_generation_is_current = _is_still_current
            if cut_in_context is not None:
                child_req._temp_group_cut_in_context = dict(cut_in_context)

            gen_task = asyncio.create_task(
                handle_chat_request(
                    child_req,
                    client_id,
                    x_chat_auth,
                    active_model,
                    use_json_protocol=False,
                )
            )
            continue_turn.generation_task = gen_task
            try:
                child_response = await gen_task
            except asyncio.CancelledError:
                saw_cancelled = True
                yield {"type": "cancelled", "reason": "superseded_by_new_user_message"}
                yield {"type": "done"}
                return
            finally:
                continue_turn.generation_task = None

            if not _is_still_current():
                saw_cancelled = True
                yield {"type": "cancelled", "reason": "superseded_by_new_user_message"}
                yield {"type": "done"}
                return

            collected_events: list[dict[str, Any]] = []

            async def _collect_child() -> None:
                async for ev in _iter_chat_response_events(child_response):
                    if isinstance(ev, dict):
                        collected_events.append(ev)

            collect_task = asyncio.create_task(_collect_child())
            continue_turn.generation_task = collect_task
            try:
                await collect_task
            except asyncio.CancelledError:
                saw_cancelled = True
                yield {"type": "cancelled", "reason": "superseded_by_new_user_message"}
                yield {"type": "done"}
                return
            finally:
                continue_turn.generation_task = None
                if not collect_task.done():
                    collect_task.cancel()
                await asyncio.gather(collect_task, return_exceptions=True)

            if not _is_still_current():
                saw_cancelled = True
                yield {"type": "cancelled", "reason": "superseded_by_new_user_message"}
                yield {"type": "done"}
                return

            visible_texts: list[str] = []
            visible_count = 0
            saw_error = False
            saw_quota = False
            saw_no_reply = False
            save_ok = False
            next_pending_interrupter: dict[str, Any] | None = None

            visible_indices = [
                idx for idx, ev in enumerate(collected_events)
                if ev.get("type") in {"assistant_paragraph", "assistant_asset"}
            ]
            speaker_name = next(
                (str(p.get("name") or "") for p in (current_session.get("participants") or []) if p.get("character_id") == selected_speaker_id),
                selected_speaker_id,
            )
            first_visible_pending = True
            schedule_base_ms = int(time.time() * 1000)
            next_display_ms = schedule_base_ms
            pending_score_task: asyncio.Task | None = None
            pending_score_remaining: list[int] = []
            pending_score_idx = -1

            try:
                for idx, event in enumerate(collected_events):
                    if not _is_still_current():
                        saw_cancelled = True
                        yield {"type": "cancelled", "reason": "superseded_by_new_user_message"}
                        break
                    etype = event.get("type")
                    if etype in {"normal_handoff_request", "accepted", "done"}:
                        continue
                    if etype == "cancelled":
                        saw_cancelled = True
                        yield event
                        break
                    if etype == "quota_exceeded":
                        saw_quota = True
                        yield event
                        continue
                    if etype == "error" or event.get("error"):
                        saw_error = True
                        yield event
                        continue
                    if etype == "no_reply":
                        saw_no_reply = True
                        yield event
                        continue
                    if etype == "save_status":
                        save_ok = bool(event.get("success"))
                        yield event
                        continue

                    if etype in {"assistant_paragraph", "assistant_asset"}:
                        if pending_score_task is not None:
                            continue_turn.generation_task = pending_score_task
                            try:
                                cut_in_res = await _await_task_with_cancel_guard(
                                    pending_score_task,
                                    _is_still_current,
                                )
                            except asyncio.CancelledError:
                                saw_cancelled = True
                                yield {"type": "cancelled", "reason": "superseded_by_new_user_message"}
                                break
                            finally:
                                continue_turn.generation_task = None
                                pending_score_task = None

                            if cut_in_res is not None:
                                undelivered_ids = [
                                    mid for mid in (
                                        _extract_event_message_id(collected_events[vi])
                                        for vi in pending_score_remaining
                                    )
                                    if mid
                                ]
                                await discard_interrupted_undelivered_bubbles(
                                    delivery_session,
                                    undelivered_ids,
                                    db_path=db_path,
                                    conversation_id=conversation_id,
                                )
                                next_pending_interrupter = cut_in_res
                                for tail_ev in collected_events[pending_score_idx + 1:]:
                                    if tail_ev.get("type") == "save_status":
                                        filtered_save = filter_save_status_for_delivered(tail_ev, undelivered_ids)
                                        save_ok = bool(filtered_save.get("success"))
                                        yield filtered_save
                                break

                        out_ev = dict(event)
                        for key_name in (
                            "display_delay_seconds",
                            "display_delay_ms",
                            "display_at_server_ms",
                            "server_now_ms",
                            "delivery_paced",
                        ):
                            out_ev.pop(key_name, None)
                        delay_seconds = _normal_message_event_delay_seconds(out_ev)
                        if first_visible_pending:
                            first_visible_pending = False
                            delay_seconds = 0.0
                        next_display_ms += int(max(0.0, float(delay_seconds or 0.0)) * 1000)
                        _annotate_normal_message_event_delay(
                            out_ev,
                            server_now_ms=schedule_base_ms,
                            display_at_server_ms=next_display_ms,
                            delay_seconds=delay_seconds,
                        )
                        if not use_json_protocol:
                            try:
                                await delivery_session.release(out_ev, child_req, delay_seconds=delay_seconds)
                            except DeliveryCancelled as cancel_exc:
                                saw_cancelled = True
                                yield {"type": "cancelled", "reason": str(cancel_exc)}
                                break
                        visible_count += 1
                        if etype == "assistant_paragraph":
                            txt = str(out_ev.get("content") or "").strip()
                            if txt:
                                visible_texts.append(txt)
                        yield out_ev

                        remaining_vis = [vi for vi in visible_indices if vi > idx]
                        if (
                            remaining_vis
                            and etype == "assistant_paragraph"
                            and len(current_session.get("participants") or []) >= 2
                            and visible_texts
                            and is_bubble_eligible_for_mid_turn_cut_in(visible_texts[-1])
                        ):
                            delivered_so_far = list(visible_texts)
                            pending_score_remaining = remaining_vis
                            pending_score_idx = idx
                            pending_score_task = asyncio.create_task(
                                evaluate_mid_turn_cut_in_after_bubble(
                                    recent_messages=raw_messages,
                                    current_scene=current_scene,
                                    session=current_session,
                                    current_speaker_id=selected_speaker_id,
                                    current_speaker_name=str(out_ev.get("speaker_name") or speaker_name),
                                    delivered_bubbles=delivered_so_far,
                                    remaining_bubble_count=len(remaining_vis),
                                    main_character_id=character_id,
                                    main_name=primary_name,
                                    username=username,
                                    db_path=db_path,
                                )
                            )
                        continue

                    yield event
            finally:
                if pending_score_task is not None and not pending_score_task.done():
                    pending_score_task.cancel()
                    await asyncio.gather(pending_score_task, return_exceptions=True)

            if saw_cancelled or not _is_still_current():
                saw_cancelled = True
                await _record_cancelled_visible_turn()
                yield {"type": "done"}
                return

            if saw_error or saw_quota or saw_no_reply or visible_count == 0:
                yield build_temp_group_state_event(current_session, should_auto_continue=False)
                yield {"type": "done"}
                return

            # 9. Record speaker turn & increment auto_continue_count (and persist pending_interrupter if below cap).
            # Departure is judged purely semantically by the 12B arbiter on the next continue/user turn
            # (no keyword/regex departure detection).
            will_hit_cap = (
                int(current_session.get("auto_continue_count") or 0) + 1
                >= int(current_session.get("max_auto_continue") or 10)
            )
            effective_pending = None if will_hit_cap else next_pending_interrupter
            turn_recorded = True
            updated = await asyncio.to_thread(
                record_speaker_turn,
                db_path, username, character_id, conversation_id,
                selected_speaker_id,
                increment_auto_continue=True,
                pending_interrupter=effective_pending,
            )

            if not updated or not updated.get("active"):
                yield build_temp_group_state_event(inactive_wire_state(), should_auto_continue=False)
                yield {"type": "done"}
                return

            next_should = bool(
                int(updated.get("auto_continue_count") or 0) < int(updated.get("max_auto_continue") or 10)
            )
            yield build_temp_group_state_event(updated, should_auto_continue=next_should)
            yield {"type": "done"}
        except asyncio.CancelledError:
            saw_cancelled = True
            await _record_cancelled_visible_turn()
            yield {"type": "cancelled", "reason": "superseded_by_new_user_message"}
            yield {"type": "done"}
        except Exception as exc:
            logger.exception("[TempGroupContinue] unexpected error: %s", exc)
            yield {"type": "error", "message": str(exc)}
            yield build_temp_group_state_event(session, should_auto_continue=False)
            yield {"type": "done"}
        finally:
            if (
                visible_count > 0
                and not turn_recorded
                and selected_speaker_id
                and not (saw_error or saw_quota or saw_no_reply)
            ):
                saw_cancelled = True
                await _record_cancelled_visible_turn()
            if delivery_session is not None:
                if saw_cancelled or not _is_still_current():
                    delivery_session.cancelled = True
                await delivery_session.finish()
            await _release_resources()

    if use_json_protocol:
        events: list[dict[str, Any]] = []
        async for evt in _run_events():
            events.append(evt)
        return JSONResponse({
            "protocol": "ponychat_chat_v1",
            "mode": "normal",
            "events": events,
        })

    async def _sse_lines():
        async for evt in _run_events():
            yield _sse_packet(evt)
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        _sse_lines(),
        media_type="text/event-stream",
        headers={"X-Accel-Buffering": "no", "Cache-Control": "no-cache"},
    )


async def activate_temp_group_for_requested_speakers(
    request: Any,
    *,
    username: str,
    character_id: str,
    conversation_id: str,
    reply_ids: list[str],
    db_path: Any = None,
) -> dict[str, Any] | None:
    """Activate or update temp group session when user @-mentions / selects a guest."""
    if not TEMP_GROUP_AUTO_CONTINUE_ENABLED or not username or not character_id or not conversation_id:
        return None
    from .normal_speaker import load_owned_visible_character
    from .temp_group_session import activate_or_add_participants

    resolved_db = resolve_db_path(db_path)
    primary_char = await load_owned_visible_character(username, character_id)
    primary_name = str((primary_char or {}).get("name") or getattr(request, "_normal_main_character_name", "") or character_id).strip()
    guests: list[dict[str, Any]] = []
    for rid in reply_ids or []:
        cid = str(rid or "").strip()
        if not cid or cid == character_id:
            continue
        guest_char = await load_owned_visible_character(username, cid)
        gname = str((guest_char or {}).get("name") or cid).strip()
        guests.append({"character_id": cid, "name": gname, "is_primary": False})
    if not guests:
        return None
    session = await asyncio.to_thread(
        activate_or_add_participants,
        resolved_db,
        username,
        character_id,
        conversation_id,
        primary_name=primary_name,
        guest_participants=guests,
        reset_auto_continue=True,
    )
    if session and session.get("active"):
        setattr(request, "_temp_group_active_for_turn", True)
        setattr(request, "_temp_group_participants", list(session.get("participants") or []))
        setattr(request, "_normal_temp_group_bypass_mention_check", True)
        setattr(request, "_normal_enable_stage3_handoff_events", False)
    return session


async def route_unmentioned_user_message_in_temp_group(
    request: Any,
    *,
    username: str,
    character_id: str,
    conversation_id: str,
    db_path: Any = None,
) -> dict[str, Any] | None:
    """Run local 12B arbiter on a user message sent without @ while temp group is active."""
    if not TEMP_GROUP_AUTO_CONTINUE_ENABLED or not username or not character_id or not conversation_id:
        return None
    from .autonomous_scene_state import read_scene_for_user

    resolved_db = resolve_db_path(db_path)
    session = await asyncio.to_thread(
        get_temp_group_session, resolved_db, username, character_id, conversation_id,
    )
    if not session or not session.get("active") or len(session.get("participants") or []) < 2:
        return None

    # Every user message resets auto_continue_count to 0.
    session = await asyncio.to_thread(
        reset_auto_continue_count, resolved_db, username, character_id, conversation_id,
    ) or session

    current_scene = await asyncio.to_thread(
        _read_current_scene_safe, resolved_db, username, character_id, conversation_id,
    )
    primary_name = next(
        (p["name"] for p in session["participants"] if p.get("is_primary") or p["character_id"] == character_id),
        character_id,
    )
    raw_decision = await run_temp_group_arbiter(
        recent_messages=list(getattr(request, "messages", None) or []),
        current_scene=current_scene,
        participants=session["participants"],
        latest_event="user_message",
        last_speaker_id=session.get("last_speaker_id") or "",
        main_character_id=character_id,
        main_name=primary_name,
        username=username,
        db_path=resolved_db,
    )
    decision = evaluate_arbiter_decision(
        raw_decision,
        session,
        event_kind="user_message",
        primary_character_id=character_id,
    )

    if decision["dissolve"]:
        dissolved_session = await asyncio.to_thread(
            dissolve_temp_group, resolved_db, username, character_id, conversation_id,
        )
        return {
            "action": "dissolve_only",
            "events": [
                dissolved_notice_event(reason="user_command"),
                build_temp_group_state_event(dissolved_session, should_auto_continue=False),
            ],
            "decision": decision,
        }

    pre_events: list[dict[str, Any]] = []
    current_session = session
    if decision["departing_ids"]:
        current_session, removed, auto_dissolved = await asyncio.to_thread(
            remove_participants,
            resolved_db, username, character_id, conversation_id,
            decision["departing_ids"],
        )
        for participant in removed:
            pre_events.append(leave_notice_event(participant.get("name") or participant.get("character_id") or ""))
        if auto_dissolved:
            pre_events.append(
                dissolved_notice_event(reason="scene_changed" if decision["scene_changed"] else "")
            )
            remaining = decision["remaining_participants"]
            responder = remaining[0]["character_id"] if len(remaining) == 1 else character_id
            setattr(request, "_temp_group_pre_events", pre_events)
            setattr(request, "_temp_group_dissolved_state", current_session)
            setattr(request, "_temp_group_active_for_turn", False)
            setattr(request, "_normal_temp_group_bypass_mention_check", True)
            setattr(request, "_normal_enable_stage3_handoff_events", False)
            return {
                "action": "route",
                "reply_ids": [responder],
                "decision": decision,
            }

    responder = decision["selected_speaker_id"] or character_id
    setattr(request, "_temp_group_pre_events", pre_events)
    setattr(request, "_temp_group_active_for_turn", True)
    setattr(request, "_temp_group_participants", list((current_session or {}).get("participants") or []))
    setattr(request, "_normal_temp_group_bypass_mention_check", True)
    setattr(request, "_normal_enable_stage3_handoff_events", False)
    return {
        "action": "route",
        "reply_ids": [responder],
        "decision": decision,
    }


async def finalize_temp_group_after_normal_turn(
    request: Any,
    *,
    last_speaker_id: str,
    last_reply_text: str,
    visible_reply_count: int,
    saw_error_or_cancel: bool,
    saw_quota_exceeded: bool,
    pending_interrupter: dict[str, Any] | None = None,
    db_path: Any = None,
) -> list[dict[str, Any]]:
    """Update temp group state after a normal /api/chat turn and return trailing SSE events."""
    dissolved_state = getattr(request, "_temp_group_dissolved_state", None)
    if dissolved_state is not None:
        return [build_temp_group_state_event(dissolved_state, should_auto_continue=False)]
    if not getattr(request, "_temp_group_active_for_turn", False):
        return []

    username = str(getattr(request, "username", "") or "").strip()
    character_id = str(getattr(request, "character_id", "") or "").strip()
    conversation_id = str(getattr(request, "conversation_id", "") or "").strip()
    resolved_db = resolve_db_path(db_path)
    if not username or not character_id or not conversation_id:
        return []

    events: list[dict[str, Any]] = []
    session = await asyncio.to_thread(
        get_temp_group_session, resolved_db, username, character_id, conversation_id,
    )
    if not session or not session.get("active"):
        return [build_temp_group_state_event(session, should_auto_continue=False)]

    if visible_reply_count > 0 and not saw_error_or_cancel and not saw_quota_exceeded and last_speaker_id:
        session = await asyncio.to_thread(
            record_speaker_turn,
            resolved_db, username, character_id, conversation_id,
            last_speaker_id,
            increment_auto_continue=False,
            pending_interrupter=pending_interrupter,
        ) or session

    should_auto = bool(
        session
        and session.get("active")
        and visible_reply_count > 0
        and not saw_error_or_cancel
        and not saw_quota_exceeded
        and int(session.get("auto_continue_count") or 0) < int(session.get("max_auto_continue") or 10)
    )
    events.append(build_temp_group_state_event(session, should_auto_continue=should_auto))
    return events


def build_temp_group_dissolve_response(
    events: list[dict[str, Any]],
    *,
    use_json_protocol: bool,
    save_ok: bool,
    save_msg: str = "",
    request: Any = None,
):
    out_events: list[dict[str, Any]] = []
    live_turn = getattr(request, "_normal_live_turn", None) if request is not None else None
    if live_turn is not None and not getattr(request, "_normal_accepted_already_streamed", False):
        latest_user = next(
            (m for m in reversed(getattr(request, "messages", None) or []) if getattr(m, "role", None) == "user" and not getattr(m, "isHidden", False)),
            None,
        )
        out_events.append({
            "type": "accepted",
            "job_id": live_turn.job_id,
            "conversation_id": getattr(request, "conversation_id", None),
            "client_message_id": getattr(latest_user, "message_id", None),
            "accepted_at_ms": int(time.time() * 1000),
        })
    out_events.extend(events)
    out_events.append({"type": "save_status", "success": save_ok, "message": save_msg or ""})
    out_events.append({"type": "done"})
    return _simple_stream_response(out_events, use_json_protocol=use_json_protocol)

