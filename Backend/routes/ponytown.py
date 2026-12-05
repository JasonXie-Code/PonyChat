"""
像素小马谷（PonyTown）联机服务与账号资料路由

- 独立签发 scope="ponytown" 的 HMAC Token，登录像素小马谷不会递增主聊天 token_version，
  也不会踢掉用户在 PonyChat App / 网页聊天中的会话。
- 支持 PonyChat 账号登录（持久化保存原创小马 OC、当前角色、上次场景/坐标/季节/时段等）
  以及访客模式（不保存资料，仅参与实时多人联机）。
- 提供 /ws/ponytown 实时多人房间 WebSocket：位置/姿态/表情/动作/手持物品/气泡聊天/室内外切图同步。
"""

from __future__ import annotations

import asyncio
import base64
import hmac
import json
import secrets
import time
from contextlib import nullcontext
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Set

try:
    import anyio
except ImportError:  # pragma: no cover
    anyio = None

from fastapi import APIRouter, Header, HTTPException, WebSocket, WebSocketDisconnect
from pydantic import BaseModel

from ..config import AUTH_SECRET, logger
from ..db import SettingsDAO, get_database, get_users_dao
from ..login_control import LOGIN_CONTROL_MESSAGE, is_app_login_allowed
from .auth import auth_token_verify

router = APIRouter(prefix="/api/ponytown", tags=["PonyTown"])

PONYTOWN_TOKEN_TTL_SEC = 7 * 24 * 3600
MAX_MULTIPLAYER_CONNECTIONS = 500
MAX_USER_SESSIONS = 4
ROMAN_NUMERALS = ("I", "II", "III", "IV")
SESSION_LIMIT_MESSAGE = f"该账号已达到同时在线上限（最多允许 {MAX_USER_SESSIONS} 开），无法继续进入小马谷"
MAX_CUSTOM_OCS = 30
MAX_PROFILE_JSON_BYTES = 256 * 1024
MAX_CHAT_LENGTH = 80
MAX_NAME_LENGTH = 24
CHAT_MIN_INTERVAL_SEC = 0.6

ALLOWED_POSTURES = {"stand", "sit", "lie"}
ALLOWED_EARS = {"up", "half", "down"}
ALLOWED_EXPRS = {
    "normal", "happy", "laugh", "sleep", "angry", "sad", "surprised",
    "sneeze", "yawn", "wink", "silly_wink", "chew",
}
ALLOWED_HELD_ITEMS = {None, "", "apple", "cupcake", "flower", "book", "lantern", "quill", "bowling_ball"}
ALLOWED_ACTIONS = {"hop", "boop", "ear_flick", "emote"}
ALLOWED_EMOTES = {"kiss", "dance", "dance_party", "applause", "laugh_anim", "nod", "head_shake"}


# =========================================================================
# HMAC Token (scope = "ponytown", independent of main chat single-login)
# =========================================================================

def ponytown_token_create(username: str) -> str:
    exp = int(time.time()) + PONYTOWN_TOKEN_TTL_SEC
    payload = json.dumps(
        {"scope": "ponytown", "username": username, "exp": exp},
        ensure_ascii=False,
    )
    payload_b64 = base64.urlsafe_b64encode(payload.encode("utf-8")).decode("ascii").rstrip("=")
    sig = hmac.new(AUTH_SECRET.encode("utf-8"), payload_b64.encode("utf-8"), "sha256").digest()
    sig_b64 = base64.urlsafe_b64encode(sig).decode("ascii").rstrip("=")
    return f"{payload_b64}.{sig_b64}"


async def ponytown_token_verify(token: str) -> Optional[str]:
    if not token or "." not in token:
        return None
    try:
        payload_b64_raw, sig_b64 = token.rsplit(".", 1)
        payload_b64_padded = payload_b64_raw + "=" * ((4 - len(payload_b64_raw) % 4) % 4)
        payload = base64.urlsafe_b64decode(payload_b64_padded)
        data = json.loads(payload.decode("utf-8"))
        if data.get("scope") != "ponytown":
            return None
        if time.time() > float(data.get("exp", 0)):
            return None
        expected_sig = hmac.new(AUTH_SECRET.encode("utf-8"), payload_b64_raw.encode("utf-8"), "sha256").digest()
        expected_b64 = base64.urlsafe_b64encode(expected_sig).decode("ascii").rstrip("=")
        if not hmac.compare_digest(sig_b64, expected_b64):
            return None
        username = str(data.get("username") or "").strip()
        if not username or not is_app_login_allowed(username):
            return None
        users_dao = get_users_dao()
        if not await users_dao.user_exists(username):
            return None
        return username
    except Exception:
        return None


async def _resolve_bearer_user(authorization: Optional[str]) -> str:
    if not authorization:
        raise HTTPException(status_code=401, detail="未提供登录凭证")
    parts = authorization.strip().split(" ", 1)
    token = parts[1].strip() if len(parts) == 2 and parts[0].lower() == "bearer" else authorization.strip()
    username = await ponytown_token_verify(token)
    if not username:
        username = await auth_token_verify(token)
    if not username:
        raise HTTPException(status_code=401, detail="登录状态已失效，请重新登录")
    return username


def _sanitize_name(value: Any, fallback: str = "小马") -> str:
    text = str(value or "").strip()
    text = "".join(ch for ch in text if ch >= " " and ch != "\x7f")
    if not text:
        return fallback
    return text[:MAX_NAME_LENGTH]


def format_account_display_name(base_name: str, slot: Optional[int], session_count: int) -> str:
    """单开不加前缀；同一账号多开（2~4 个）时在名字前标注罗马数字序号（I、II、III、IV）。"""
    if session_count <= 1 or slot is None or not (1 <= slot <= len(ROMAN_NUMERALS)):
        return base_name
    return f"{ROMAN_NUMERALS[slot - 1]}·{base_name}"


def _sanitize_room(value: Any) -> str:
    raw = str(value or "ponyville").strip()
    if not raw or len(raw) > 64:
        return "ponyville"
    cleaned = "".join(ch for ch in raw if ch.isalnum() or ch in ("_", "-", ":"))
    return cleaned or "ponyville"


def _sanitize_config(cfg: Any) -> Dict[str, Any]:
    if not isinstance(cfg, dict):
        return {}
    try:
        raw = json.dumps(cfg, ensure_ascii=False)
        if len(raw.encode("utf-8")) > 16384:
            return {}
        return json.loads(raw)
    except Exception:
        return {}


def _sanitize_overlays(ov: Any) -> Dict[str, bool]:
    if not isinstance(ov, dict):
        return {"blush": False, "tears": False, "cry": False, "hearts": False, "sleepZzz": False}
    return {
        "blush": bool(ov.get("blush")),
        "tears": bool(ov.get("tears")),
        "cry": bool(ov.get("cry")),
        "hearts": bool(ov.get("hearts")),
        "sleepZzz": bool(ov.get("sleepZzz")),
    }


def _sanitize_profile_payload(data: Dict[str, Any]) -> Dict[str, Any]:
    out: Dict[str, Any] = {}
    if "active_char_id" in data and data["active_char_id"] is not None:
        out["active_char_id"] = str(data["active_char_id"]).strip()[:64]
    if "display_name" in data and data["display_name"] is not None:
        out["display_name"] = _sanitize_name(data["display_name"], "")
    if "custom_ocs" in data and isinstance(data["custom_ocs"], list):
        clean_ocs: List[Dict[str, Any]] = []
        for item in data["custom_ocs"][:MAX_CUSTOM_OCS]:
            if not isinstance(item, dict):
                continue
            oc_id = str(item.get("id") or "").strip()[:64]
            if not oc_id:
                continue
            clean_ocs.append({
                "id": oc_id,
                "zhName": _sanitize_name(item.get("zhName") or item.get("name"), "我的原创小马"),
                "enName": str(item.get("enName") or "Custom Pony").strip()[:32],
                "isCustom": True,
                "updatedAt": int(item.get("updatedAt") or int(time.time() * 1000)),
                "config": _sanitize_config(item.get("config")),
            })
        out["custom_ocs"] = clean_ocs
    if "last_scene" in data and data["last_scene"] is not None:
        out["last_scene"] = _sanitize_room(data["last_scene"])
    for coord in ("last_x", "last_y"):
        if coord in data and data[coord] is not None:
            try:
                val = float(data[coord])
                if -1000.0 <= val <= 20000.0:
                    out[coord] = round(val, 1)
            except (TypeError, ValueError):
                pass
    if "season" in data and str(data["season"]) in ("spring", "summer", "autumn", "winter"):
        out["season"] = str(data["season"])
    if "time_idx" in data and data["time_idx"] is not None:
        try:
            t_idx = int(data["time_idx"])
            if 0 <= t_idx <= 2:
                out["time_idx"] = t_idx
        except (TypeError, ValueError):
            pass
    out["updated_at"] = int(time.time() * 1000)
    raw = json.dumps(out, ensure_ascii=False).encode("utf-8")
    if len(raw) > MAX_PROFILE_JSON_BYTES:
        raise HTTPException(status_code=400, detail="保存的资料体积过大")
    return out


async def _load_user_ponytown_bundle(username: str) -> Dict[str, Any]:
    users_dao = get_users_dao()
    user = await users_dao.get_user(username)
    if not user:
        raise HTTPException(status_code=404, detail="用户不存在")
    db = get_database()
    await db.init()
    settings_dao = SettingsDAO(db)
    settings = await settings_dao.load_settings(username) or {}
    nickname = _sanitize_name(settings.get("nickname") or username, username)
    profile = settings.get("ponytown_profile")
    if not isinstance(profile, dict):
        profile = {}
    return {
        "user": {
            "username": username,
            "nickname": nickname,
            "role": user.get("role", "user"),
        },
        "profile": profile,
    }


# =========================================================================
# HTTP Endpoints: Login, Token Exchange, Profile Load/Save, Server Status
# =========================================================================

class PonyTownLoginRequest(BaseModel):
    username: str
    password: str


class PonyTownTokenExchangeRequest(BaseModel):
    token: str
    enter: bool = False


class PonyTownProfileUpdateRequest(BaseModel):
    active_char_id: Optional[str] = None
    display_name: Optional[str] = None
    custom_ocs: Optional[List[Dict[str, Any]]] = None
    last_scene: Optional[str] = None
    last_x: Optional[float] = None
    last_y: Optional[float] = None
    season: Optional[str] = None
    time_idx: Optional[int] = None


@router.post("/auth/login")
async def ponytown_login(req: PonyTownLoginRequest):
    """使用 PonyChat 账号登录像素小马谷（不影响主聊天单点登录会话）。"""
    username = req.username.strip()
    password = req.password
    if not username or not password:
        raise HTTPException(status_code=400, detail="请输入用户名和密码")
    if not is_app_login_allowed(username):
        raise HTTPException(status_code=403, detail=LOGIN_CONTROL_MESSAGE)

    users_dao = get_users_dao()
    user = await users_dao.get_user(username)
    if not user or not await users_dao.verify_password(username, password):
        raise HTTPException(status_code=401, detail="用户名或密码错误")

    active_sessions = hub.account_session_count(username)
    if active_sessions >= MAX_USER_SESSIONS:
        raise HTTPException(status_code=409, detail=SESSION_LIMIT_MESSAGE)

    await users_dao.update_last_active(username)
    bundle = await _load_user_ponytown_bundle(username)
    game_token = ponytown_token_create(username)
    logger.info(f"🐴 [PonyTown] 账号登录成功: {username} (active_sessions={active_sessions})")
    return {
        "success": True,
        "game_token": game_token,
        "user": bundle["user"],
        "profile": bundle["profile"],
        "active_sessions": active_sessions,
        "max_sessions": MAX_USER_SESSIONS,
    }


@router.post("/auth/token-exchange")
async def ponytown_token_exchange(req: PonyTownTokenExchangeRequest):
    """用已有的 PonyChat auth_token 或 PonyTown game_token 校验并换取最新游戏会话与资料。"""
    token = (req.token or "").strip()
    username = await ponytown_token_verify(token)
    if not username:
        username = await auth_token_verify(token)
    if not username:
        raise HTTPException(status_code=401, detail="登录状态已失效，请重新登录")

    active_sessions = hub.account_session_count(username)
    if req.enter and active_sessions >= MAX_USER_SESSIONS:
        raise HTTPException(status_code=409, detail=SESSION_LIMIT_MESSAGE)

    bundle = await _load_user_ponytown_bundle(username)
    game_token = ponytown_token_create(username)
    return {
        "success": True,
        "game_token": game_token,
        "user": bundle["user"],
        "profile": bundle["profile"],
        "active_sessions": active_sessions,
        "max_sessions": MAX_USER_SESSIONS,
    }


@router.get("/profile")
async def get_ponytown_profile(authorization: Optional[str] = Header(default=None)):
    username = await _resolve_bearer_user(authorization)
    bundle = await _load_user_ponytown_bundle(username)
    return {
        "success": True,
        "user": bundle["user"],
        "profile": bundle["profile"],
    }


@router.put("/profile")
async def save_ponytown_profile(
    req: PonyTownProfileUpdateRequest,
    authorization: Optional[str] = Header(default=None),
):
    username = await _resolve_bearer_user(authorization)
    patch = _sanitize_profile_payload(req.model_dump(exclude_none=True))
    db = get_database()
    await db.init()
    settings_dao = SettingsDAO(db)
    ok = await settings_dao.merge_settings(username, {"ponytown_profile": patch})
    if not ok:
        raise HTTPException(status_code=500, detail="保存资料失败")
    bundle = await _load_user_ponytown_bundle(username)
    return {
        "success": True,
        "profile": bundle["profile"],
    }


@router.get("/status")
async def get_ponytown_status():
    return {
        "success": True,
        "online_count": hub.total_players(),
        "rooms": hub.room_counts(),
    }


# =========================================================================
# Real-Time Multiplayer Room Hub (WebSocket /ws/ponytown)
# =========================================================================

@dataclass
class ConnectedPlayer:
    session_id: str
    websocket: WebSocket
    account_type: str  # "account" | "guest"
    username: Optional[str]
    display_name: str
    room: str
    base_display_name: str = ""
    account_slot: Optional[int] = None
    session_count: int = 1
    char_id: str = "twilight"
    pony_name: str = "紫悦"
    x: float = 2538.0
    y: float = 2014.0
    z: float = 0.0
    vx: float = 0.0
    vy: float = 0.0
    facing_right: bool = False
    head_turn: bool = False
    posture: str = "stand"
    flying: bool = False
    trot_mode: bool = True
    expr: str = "normal"
    overlays: Dict[str, bool] = field(default_factory=lambda: {
        "blush": False, "tears": False, "cry": False, "hearts": False, "sleepZzz": False,
    })
    ear_state: str = "up"
    held_item: Optional[str] = None
    magic_active: bool = False
    config: Dict[str, Any] = field(default_factory=dict)
    last_chat_ts: float = 0.0
    joined_at: float = field(default_factory=time.time)

    def __post_init__(self) -> None:
        if not self.base_display_name:
            self.base_display_name = self.display_name

    def to_public_dict(self) -> Dict[str, Any]:
        return {
            "id": self.session_id,
            "accountType": self.account_type,
            "displayName": self.display_name,
            "baseDisplayName": self.base_display_name,
            "sessionSlot": self.account_slot,
            "sessionCount": self.session_count,
            "room": self.room,
            "charId": self.char_id,
            "name": self.pony_name,
            "x": self.x,
            "y": self.y,
            "z": self.z,
            "vx": self.vx,
            "vy": self.vy,
            "facingRight": self.facing_right,
            "headTurn": self.head_turn,
            "posture": self.posture,
            "flying": self.flying,
            "trotMode": self.trot_mode,
            "expr": self.expr,
            "overlays": self.overlays,
            "earState": self.ear_state,
            "heldItem": self.held_item,
            "magicActive": self.magic_active,
            "config": self.config,
        }

    def apply_state(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        for attr, key in (("x", "x"), ("y", "y"), ("z", "z"), ("vx", "vx"), ("vy", "vy")):
            if key in payload and payload[key] is not None:
                try:
                    v = float(payload[key])
                    if -2000.0 <= v <= 20000.0:
                        setattr(self, attr, round(v, 2))
                except (TypeError, ValueError):
                    pass
        if "facingRight" in payload:
            self.facing_right = bool(payload["facingRight"])
        if "headTurn" in payload:
            self.head_turn = bool(payload["headTurn"])
        if "posture" in payload and payload["posture"] in ALLOWED_POSTURES:
            self.posture = str(payload["posture"])
        if "flying" in payload:
            self.flying = bool(payload["flying"])
        if "trotMode" in payload:
            self.trot_mode = bool(payload["trotMode"])
        if "expr" in payload and payload["expr"] in ALLOWED_EXPRS:
            self.expr = str(payload["expr"])
        if "overlays" in payload:
            self.overlays = _sanitize_overlays(payload["overlays"])
        if "earState" in payload and payload["earState"] in ALLOWED_EARS:
            self.ear_state = str(payload["earState"])
        if "heldItem" in payload:
            item = payload["heldItem"]
            self.held_item = item if (item in ALLOWED_HELD_ITEMS and item) else None
        if "magicActive" in payload:
            self.magic_active = bool(payload["magicActive"])

        return {
            "id": self.session_id,
            "x": self.x,
            "y": self.y,
            "z": self.z,
            "vx": self.vx,
            "vy": self.vy,
            "facingRight": self.facing_right,
            "headTurn": self.head_turn,
            "posture": self.posture,
            "flying": self.flying,
            "trotMode": self.trot_mode,
            "expr": self.expr,
            "overlays": self.overlays,
            "earState": self.ear_state,
            "heldItem": self.held_item,
            "magicActive": self.magic_active,
        }


class PonyTownMultiplayerHub:
    def __init__(self) -> None:
        self._players: Dict[str, ConnectedPlayer] = {}
        self._rooms: Dict[str, Set[str]] = {}
        # username -> {slot (1..MAX_USER_SESSIONS): session_id}
        self._account_sessions: Dict[str, Dict[int, str]] = {}
        self._lock = asyncio.Lock()

    def total_players(self) -> int:
        return len(self._players)

    def room_counts(self) -> Dict[str, int]:
        return {room: len(ids) for room, ids in self._rooms.items() if ids}

    def account_session_count(self, username: str) -> int:
        if not username:
            return 0
        slots = self._account_sessions.get(username)
        if not slots:
            return 0
        return sum(1 for sid in slots.values() if sid in self._players)

    def is_account_full(self, username: str) -> bool:
        return self.account_session_count(username) >= MAX_USER_SESSIONS

    def _prune_account_slots_locked(self, username: str) -> Dict[int, str]:
        slots = self._account_sessions.get(username)
        if not slots:
            return {}
        dead = [slot for slot, sid in slots.items() if sid not in self._players]
        for slot in dead:
            del slots[slot]
        if not slots:
            self._account_sessions.pop(username, None)
            return {}
        return slots

    async def _safe_send(self, ws: WebSocket, message: Dict[str, Any]) -> bool:
        try:
            await ws.send_json(message)
            return True
        except Exception:
            return False

    async def _broadcast_room(
        self,
        room: str,
        message: Dict[str, Any],
        exclude_id: Optional[str] = None,
    ) -> None:
        async with self._lock:
            ids = list(self._rooms.get(room, set()))
            targets = [
                self._players[pid].websocket
                for pid in ids
                if pid != exclude_id and pid in self._players
            ]
        if not targets:
            return
        await asyncio.gather(*(self._safe_send(ws, message) for ws in targets), return_exceptions=True)

    async def register(self, player: ConnectedPlayer) -> List[Dict[str, Any]]:
        identity_updates: List[Dict[str, Any]] = []

        async with self._lock:
            if len(self._players) >= MAX_MULTIPLAYER_CONNECTIONS:
                raise RuntimeError("server_full")
            if player.account_type == "account" and player.username:
                slots = self._prune_account_slots_locked(player.username)
                if len(slots) >= MAX_USER_SESSIONS:
                    raise RuntimeError("session_limit_reached")
                if not slots:
                    slots = {}
                    self._account_sessions[player.username] = slots
                assigned_slot = next(
                    s for s in range(1, MAX_USER_SESSIONS + 1) if s not in slots
                )
                player.account_slot = assigned_slot
                slots[assigned_slot] = player.session_id
                count = len(slots)
                player.session_count = count
                player.display_name = format_account_display_name(
                    player.base_display_name, assigned_slot, count
                )
                for sib_slot, sib_sid in list(slots.items()):
                    if sib_sid == player.session_id:
                        continue
                    sib = self._players.get(sib_sid)
                    if not sib:
                        continue
                    new_dn = format_account_display_name(sib.base_display_name, sib_slot, count)
                    if sib.display_name != new_dn or sib.session_count != count or sib.account_slot != sib_slot:
                        sib.account_slot = sib_slot
                        sib.session_count = count
                        sib.display_name = new_dn
                        identity_updates.append({
                            "room": sib.room,
                            "payload": {
                                "type": "player_identity",
                                "id": sib.session_id,
                                "displayName": sib.display_name,
                                "baseDisplayName": sib.base_display_name,
                                "sessionSlot": sib.account_slot,
                                "sessionCount": sib.session_count,
                            },
                        })

            self._players[player.session_id] = player
            self._rooms.setdefault(player.room, set()).add(player.session_id)
            peers = [
                self._players[pid].to_public_dict()
                for pid in self._rooms[player.room]
                if pid != player.session_id and pid in self._players
            ]
            online_count = len(self._players)
            room_count = len(self._rooms[player.room])

        # 先把同账号已有会话的序号更新通知到各自房间（包含已有会话自身，排除尚未收到 welcome 的新会话）
        for upd in identity_updates:
            await self._broadcast_room(
                upd["room"],
                upd["payload"],
                exclude_id=player.session_id,
            )

        await self._broadcast_room(
            player.room,
            {
                "type": "player_join",
                "player": player.to_public_dict(),
                "onlineCount": online_count,
                "roomCount": room_count,
            },
            exclude_id=player.session_id,
        )
        return peers

    async def unregister(self, session_id: str) -> None:
        left_room: Optional[str] = None
        identity_updates: List[Dict[str, Any]] = []

        async with self._lock:
            player = self._players.pop(session_id, None)
            if not player:
                return
            left_room = player.room
            if left_room in self._rooms:
                self._rooms[left_room].discard(session_id)
                if not self._rooms[left_room]:
                    del self._rooms[left_room]

            if player.account_type == "account" and player.username:
                slots = self._account_sessions.get(player.username)
                if slots:
                    for slot_key in [k for k, sid in slots.items() if sid == session_id]:
                        del slots[slot_key]
                    slots = self._prune_account_slots_locked(player.username)
                    if len(slots) == 1:
                        # 仅剩单开：重置槽位为 1 并去掉罗马数字前缀
                        old_slot, sole_sid = next(iter(slots.items()))
                        sole = self._players.get(sole_sid)
                        if sole:
                            if old_slot != 1:
                                del slots[old_slot]
                                slots[1] = sole_sid
                            sole.account_slot = 1
                            sole.session_count = 1
                            sole.display_name = format_account_display_name(
                                sole.base_display_name, 1, 1
                            )
                            identity_updates.append({
                                "room": sole.room,
                                "payload": {
                                    "type": "player_identity",
                                    "id": sole.session_id,
                                    "displayName": sole.display_name,
                                    "baseDisplayName": sole.base_display_name,
                                    "sessionSlot": sole.account_slot,
                                    "sessionCount": sole.session_count,
                                },
                            })
                    elif len(slots) >= 2:
                        count = len(slots)
                        for sib_slot, sib_sid in list(slots.items()):
                            sib = self._players.get(sib_sid)
                            if not sib:
                                continue
                            new_dn = format_account_display_name(
                                sib.base_display_name, sib_slot, count
                            )
                            if sib.display_name != new_dn or sib.session_count != count:
                                sib.account_slot = sib_slot
                                sib.session_count = count
                                sib.display_name = new_dn
                                identity_updates.append({
                                    "room": sib.room,
                                    "payload": {
                                        "type": "player_identity",
                                        "id": sib.session_id,
                                        "displayName": sib.display_name,
                                        "baseDisplayName": sib.base_display_name,
                                        "sessionSlot": sib.account_slot,
                                        "sessionCount": sib.session_count,
                                    },
                                })

            online_count = len(self._players)
            room_count = len(self._rooms.get(left_room, set()))

        if left_room:
            await self._broadcast_room(
                left_room,
                {
                    "type": "player_leave",
                    "id": session_id,
                    "onlineCount": online_count,
                    "roomCount": room_count,
                },
            )
        for upd in identity_updates:
            await self._broadcast_room(upd["room"], upd["payload"])

    async def move_room(self, player: ConnectedPlayer, new_room: str, x: Optional[float], y: Optional[float]) -> Dict[str, Any]:
        new_room = _sanitize_room(new_room)
        old_room = player.room
        if x is not None:
            try:
                player.x = round(float(x), 2)
            except (TypeError, ValueError):
                pass
        if y is not None:
            try:
                player.y = round(float(y), 2)
            except (TypeError, ValueError):
                pass
        player.vx = 0.0
        player.vy = 0.0
        player.z = 0.0
        player.posture = "stand"
        player.flying = False

        async with self._lock:
            if old_room != new_room:
                if old_room in self._rooms:
                    self._rooms[old_room].discard(player.session_id)
                    if not self._rooms[old_room]:
                        del self._rooms[old_room]
                player.room = new_room
                self._rooms.setdefault(new_room, set()).add(player.session_id)
            peers = [
                self._players[pid].to_public_dict()
                for pid in self._rooms.get(new_room, set())
                if pid != player.session_id and pid in self._players
            ]
            online_count = len(self._players)
            old_room_count = len(self._rooms.get(old_room, set()))
            new_room_count = len(self._rooms.get(new_room, set()))

        if old_room != new_room:
            await self._broadcast_room(
                old_room,
                {
                    "type": "player_leave",
                    "id": player.session_id,
                    "onlineCount": online_count,
                    "roomCount": old_room_count,
                },
            )
            await self._broadcast_room(
                new_room,
                {
                    "type": "player_join",
                    "player": player.to_public_dict(),
                    "onlineCount": online_count,
                    "roomCount": new_room_count,
                },
                exclude_id=player.session_id,
            )
        return {
            "type": "room_snapshot",
            "room": new_room,
            "players": peers,
            "onlineCount": online_count,
            "roomCount": new_room_count,
        }

    async def relay_state(self, player: ConnectedPlayer, payload: Dict[str, Any]) -> None:
        delta = player.apply_state(payload)
        delta["type"] = "player_state"
        await self._broadcast_room(player.room, delta, exclude_id=player.session_id)

    async def relay_avatar(self, player: ConnectedPlayer, payload: Dict[str, Any]) -> None:
        if "charId" in payload and payload["charId"]:
            player.char_id = str(payload["charId"]).strip()[:64]
        if "name" in payload and payload["name"]:
            player.pony_name = _sanitize_name(payload["name"], player.pony_name)
        if "config" in payload:
            player.config = _sanitize_config(payload["config"])
        await self._broadcast_room(
            player.room,
            {
                "type": "player_avatar",
                "id": player.session_id,
                "charId": player.char_id,
                "name": player.pony_name,
                "config": player.config,
            },
            exclude_id=player.session_id,
        )

    async def relay_chat(self, player: ConnectedPlayer, text: str) -> None:
        now = time.time()
        if now - player.last_chat_ts < CHAT_MIN_INTERVAL_SEC:
            return
        clean = "".join(ch for ch in str(text or "").strip() if ch >= " " and ch != "\x7f")[:MAX_CHAT_LENGTH]
        if not clean:
            return
        player.last_chat_ts = now
        await self._broadcast_room(
            player.room,
            {
                "type": "player_chat",
                "id": player.session_id,
                "displayName": player.display_name,
                "ponyName": player.pony_name,
                "text": clean,
                "ts": int(now * 1000),
            },
            exclude_id=player.session_id,
        )

    async def relay_action(self, player: ConnectedPlayer, payload: Dict[str, Any]) -> None:
        kind = str(payload.get("kind") or "").strip()
        if kind not in ALLOWED_ACTIONS:
            return
        msg: Dict[str, Any] = {
            "type": "player_action",
            "id": player.session_id,
            "kind": kind,
        }
        if kind == "emote":
            action_id = str(payload.get("actionId") or "").strip()
            if action_id not in ALLOWED_EMOTES:
                return
            msg["actionId"] = action_id
        target_id = payload.get("targetId")
        if target_id:
            msg["targetId"] = str(target_id).strip()[:64]
        await self._broadcast_room(player.room, msg, exclude_id=player.session_id)


hub = PonyTownMultiplayerHub()


async def handle_ponytown_websocket(websocket: WebSocket) -> None:
    """/ws/ponytown 实时多人联机入口。"""
    await websocket.accept()
    player: Optional[ConnectedPlayer] = None
    registered = False
    try:
        raw_hello = await asyncio.wait_for(websocket.receive_text(), timeout=12.0)
        hello = json.loads(raw_hello)
        if not isinstance(hello, dict) or hello.get("type") != "hello":
            await websocket.send_json({"type": "error", "code": "invalid_hello", "message": "握手协议错误"})
            await websocket.close(code=1008)
            return

        mode = str(hello.get("mode") or "guest").strip().lower()
        account_type = "guest"
        username: Optional[str] = None
        display_name = ""

        if mode == "account":
            token = str(hello.get("token") or "").strip()
            verified = await ponytown_token_verify(token)
            if not verified:
                verified = await auth_token_verify(token)
            if not verified:
                await websocket.send_json({"type": "error", "code": "auth_failed", "message": "账号凭证无效或已过期"})
                await websocket.close(code=4001)
                return
            account_type = "account"
            username = verified
            try:
                bundle = await _load_user_ponytown_bundle(verified)
                display_name = bundle["user"]["nickname"]
            except Exception:
                display_name = verified
            session_id = f"u_{secrets.token_hex(4)}"
        else:
            account_type = "guest"
            suffix = secrets.token_hex(2).upper()
            guest_name = _sanitize_name(hello.get("guestName"), f"访客小马#{suffix}")
            display_name = guest_name
            session_id = f"g_{secrets.token_hex(4)}"

        room = _sanitize_room(hello.get("room"))
        init_p = hello.get("player") if isinstance(hello.get("player"), dict) else {}
        player = ConnectedPlayer(
            session_id=session_id,
            websocket=websocket,
            account_type=account_type,
            username=username,
            display_name=display_name,
            base_display_name=display_name,
            room=room,
            char_id=str(init_p.get("charId") or "twilight").strip()[:64],
            pony_name=_sanitize_name(init_p.get("name"), "紫悦"),
            config=_sanitize_config(init_p.get("config")),
        )
        player.apply_state(init_p)

        try:
            peers = await hub.register(player)
            registered = True
        except RuntimeError as exc:
            if str(exc) == "session_limit_reached":
                await websocket.send_json({
                    "type": "error",
                    "code": "session_limit_reached",
                    "maxSessions": MAX_USER_SESSIONS,
                    "message": SESSION_LIMIT_MESSAGE,
                })
                await websocket.close(code=4003, reason="Session limit reached")
                return
            await websocket.send_json({"type": "error", "code": "server_full", "message": "当前联机人数已满，请稍后再试"})
            await websocket.close(code=1013)
            return

        await websocket.send_json({
            "type": "welcome",
            "selfId": player.session_id,
            "accountType": player.account_type,
            "username": player.username,
            "displayName": player.display_name,
            "baseDisplayName": player.base_display_name,
            "sessionSlot": player.account_slot,
            "sessionCount": player.session_count,
            "maxSessions": MAX_USER_SESSIONS,
            "room": player.room,
            "onlineCount": hub.total_players(),
            "roomCount": len(peers) + 1,
            "players": peers,
        })
        logger.info(
            f"🌐 [PonyTown WS] 玩家加入: id={player.session_id} type={player.account_type} "
            f"name={player.display_name} room={player.room} online={hub.total_players()}"
        )

        while True:
            raw_msg = await asyncio.wait_for(websocket.receive_text(), timeout=65.0)
            if raw_msg == "ping":
                await websocket.send_text("pong")
                continue
            try:
                msg = json.loads(raw_msg)
            except json.JSONDecodeError:
                continue
            if not isinstance(msg, dict):
                continue
            mtype = msg.get("type")
            if mtype == "ping":
                await websocket.send_json({"type": "pong", "ts": int(time.time() * 1000)})
            elif mtype == "state":
                await hub.relay_state(player, msg)
            elif mtype == "avatar":
                await hub.relay_avatar(player, msg)
            elif mtype == "chat":
                await hub.relay_chat(player, msg.get("text", ""))
            elif mtype == "action":
                await hub.relay_action(player, msg)
            elif mtype == "room":
                snapshot = await hub.move_room(player, msg.get("room", "ponyville"), msg.get("x"), msg.get("y"))
                await websocket.send_json(snapshot)

    except asyncio.TimeoutError:
        try:
            await websocket.close(code=1001, reason="Idle timeout")
        except Exception:
            pass
    except WebSocketDisconnect:
        pass
    except Exception as exc:
        logger.warning(f"⚠️ [PonyTown WS] 连接异常: {exc}")
    finally:
        if registered and player is not None:
            shield_ctx = anyio.CancelScope(shield=True) if anyio is not None else nullcontext()
            with shield_ctx:
                await hub.unregister(player.session_id)
            logger.info(
                f"🌐 [PonyTown WS] 玩家离开: id={player.session_id} "
                f"name={player.display_name} online={hub.total_players()}"
            )
