"""像素小马谷（PonyTown）账号登录、资料保存与 WebSocket 多人联机测试。"""

import os
import sqlite3
import tempfile
import unittest
from unittest.mock import patch

from fastapi import FastAPI, WebSocket
from fastapi.testclient import TestClient

from Backend.db.users_dao import UsersDAO
from Backend.routes import ponytown


class _LightweightTestDB:
    """轻量级测试 SQLite 封装（仅创建 users 与 user_settings 表，避免启动 16 连接后台池）。"""

    def __init__(self, db_path: str):
        self.db_path = db_path
        conn = sqlite3.connect(db_path)
        try:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT UNIQUE NOT NULL,
                    password TEXT NOT NULL,
                    gender TEXT DEFAULT 'male',
                    theme TEXT DEFAULT 'dark',
                    role TEXT DEFAULT 'user',
                    avatar TEXT,
                    token_version INTEGER DEFAULT 0,
                    created_at TEXT,
                    last_active TEXT,
                    updated_at TEXT
                );
                CREATE TABLE IF NOT EXISTS user_settings (
                    user_id INTEGER PRIMARY KEY,
                    settings TEXT NOT NULL,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                );
                """
            )
            conn.execute(
                "INSERT INTO users (username, password, gender, role, token_version) VALUES (?, ?, ?, ?, ?)",
                ("twilight_test", "secret123", "female", "user", 3),
            )
            conn.commit()
        finally:
            conn.close()

    async def init(self):
        return None

    async def _get_user_id(self, conn, username: str) -> int:
        async with conn.execute("SELECT id FROM users WHERE username = ?", (username,)) as cur:
            row = await cur.fetchone()
            if not row:
                raise ValueError(f"User not found: {username}")
            return int(row[0])


def _read_token_version(db_path: str, username: str) -> int:
    conn = sqlite3.connect(db_path)
    try:
        row = conn.execute("SELECT token_version FROM users WHERE username = ?", (username,)).fetchone()
        return int(row[0] or 0) if row else 0
    finally:
        conn.close()


class TestPonyTownMultiplayerAndAuth(unittest.TestCase):
    def setUp(self):
        self._tmpdir = tempfile.TemporaryDirectory()
        self.db_path = os.path.join(self._tmpdir.name, "test_ponytown.db")
        self.app_db = _LightweightTestDB(self.db_path)
        self.app_users_dao = UsersDAO(self.app_db)
        self.test_hub = ponytown.PonyTownMultiplayerHub()

        self.app = FastAPI()
        self.app.include_router(ponytown.router)

        @self.app.websocket("/ws/ponytown")
        async def _ws(ws: WebSocket):
            await ponytown.handle_ponytown_websocket(ws)

        self._patches = [
            patch.object(ponytown, "get_database", return_value=self.app_db),
            patch.object(ponytown, "get_users_dao", return_value=self.app_users_dao),
            patch.object(ponytown, "is_app_login_allowed", return_value=True),
            patch.object(ponytown, "hub", self.test_hub),
        ]
        for p in self._patches:
            p.start()

    def tearDown(self):
        for p in reversed(self._patches):
            p.stop()
        self._tmpdir.cleanup()

    def test_account_login_and_profile_persistence_without_incrementing_token_version(self):
        before_v = _read_token_version(self.db_path, "twilight_test")

        with TestClient(self.app) as client:
            # Wrong password rejected
            bad = client.post(
                "/api/ponytown/auth/login",
                json={"username": "twilight_test", "password": "wrong"},
            )
            self.assertEqual(bad.status_code, 401)

            # Valid login succeeds and does NOT bump main chat token_version
            ok = client.post(
                "/api/ponytown/auth/login",
                json={"username": "twilight_test", "password": "secret123"},
            )
            self.assertEqual(ok.status_code, 200)
            body = ok.json()
            self.assertTrue(body["success"])
            token = body["game_token"]
            self.assertTrue(token)
            self.assertEqual(body["user"]["username"], "twilight_test")

            after_v = _read_token_version(self.db_path, "twilight_test")
            self.assertEqual(before_v, after_v)

            # Save profile
            put_res = client.put(
                "/api/ponytown/profile",
                headers={"Authorization": f"Bearer {token}"},
                json={
                    "active_char_id": "oc_star1",
                    "season": "winter",
                    "time_idx": 2,
                    "last_scene": "ponyville",
                    "last_x": 1234.5,
                    "last_y": 987.2,
                    "custom_ocs": [
                        {
                            "id": "oc_star1",
                            "zhName": "星海小马",
                            "enName": "Starlight OC",
                            "config": {"coat": "#8fd3ff", "species": "unicorn"},
                        }
                    ],
                },
            )
            self.assertEqual(put_res.status_code, 200)

            # Reload via token-exchange
            ex = client.post("/api/ponytown/auth/token-exchange", json={"token": token})
            self.assertEqual(ex.status_code, 200)
            prof = ex.json()["profile"]
            self.assertEqual(prof["active_char_id"], "oc_star1")
            self.assertEqual(prof["season"], "winter")
            self.assertEqual(prof["time_idx"], 2)
            self.assertEqual(len(prof["custom_ocs"]), 1)
            self.assertEqual(prof["custom_ocs"][0]["zhName"], "星海小马")

    def test_multiplayer_account_and_guest_realtime_sync(self):
        with TestClient(self.app) as client:
            login_res = client.post(
                "/api/ponytown/auth/login",
                json={"username": "twilight_test", "password": "secret123"},
            )
            game_token = login_res.json()["game_token"]

            with client.websocket_connect("/ws/ponytown") as ws_acc:
                ws_acc.send_json({
                    "type": "hello",
                    "mode": "account",
                    "token": game_token,
                    "room": "ponyville",
                    "player": {"charId": "twilight", "name": "紫悦", "x": 100, "y": 200},
                })
                welcome_acc = ws_acc.receive_json()
                self.assertEqual(welcome_acc["type"], "welcome")
                self.assertEqual(welcome_acc["accountType"], "account")
                self.assertEqual(welcome_acc["onlineCount"], 1)
                acc_id = welcome_acc["selfId"]

                with client.websocket_connect("/ws/ponytown") as ws_guest:
                    ws_guest.send_json({
                        "type": "hello",
                        "mode": "guest",
                        "guestName": "路过的小马",
                        "room": "ponyville",
                        "player": {"charId": "pinkie", "name": "碧琪", "x": 140, "y": 210},
                    })
                    welcome_guest = ws_guest.receive_json()
                    self.assertEqual(welcome_guest["type"], "welcome")
                    self.assertEqual(welcome_guest["accountType"], "guest")
                    self.assertEqual(welcome_guest["displayName"], "路过的小马")
                    self.assertEqual(welcome_guest["onlineCount"], 2)
                    self.assertEqual(len(welcome_guest["players"]), 1)
                    self.assertEqual(welcome_guest["players"][0]["id"], acc_id)
                    guest_id = welcome_guest["selfId"]

                    # Account player receives guest join
                    join_msg = ws_acc.receive_json()
                    self.assertEqual(join_msg["type"], "player_join")
                    self.assertEqual(join_msg["player"]["id"], guest_id)
                    self.assertEqual(join_msg["player"]["accountType"], "guest")

                    # Guest moves -> Account receives state
                    ws_guest.send_json({
                        "type": "state",
                        "x": 165,
                        "y": 225,
                        "facingRight": True,
                        "posture": "sit",
                        "expr": "happy",
                    })
                    st_msg = ws_acc.receive_json()
                    self.assertEqual(st_msg["type"], "player_state")
                    self.assertEqual(st_msg["id"], guest_id)
                    self.assertEqual(st_msg["x"], 165.0)
                    self.assertEqual(st_msg["posture"], "sit")
                    self.assertEqual(st_msg["expr"], "happy")

                    # Account chats -> Guest receives chat
                    ws_acc.send_json({"type": "chat", "text": "你好呀小马！"})
                    chat_msg = ws_guest.receive_json()
                    self.assertEqual(chat_msg["type"], "player_chat")
                    self.assertEqual(chat_msg["id"], acc_id)
                    self.assertEqual(chat_msg["text"], "你好呀小马！")

                    # Guest boops Account -> Account receives action
                    ws_guest.send_json({"type": "action", "kind": "boop", "targetId": acc_id})
                    act_msg = ws_acc.receive_json()
                    self.assertEqual(act_msg["type"], "player_action")
                    self.assertEqual(act_msg["kind"], "boop")
                    self.assertEqual(act_msg["targetId"], acc_id)

                    # Guest enters interior -> Account receives player_leave, Guest receives room_snapshot
                    ws_guest.send_json({"type": "room", "room": "interior:sugarcube", "x": 50, "y": 60})
                    snap = ws_guest.receive_json()
                    self.assertEqual(snap["type"], "room_snapshot")
                    self.assertEqual(snap["room"], "interior:sugarcube")
                    self.assertEqual(snap["players"], [])

                    leave_msg = ws_acc.receive_json()
                    self.assertEqual(leave_msg["type"], "player_leave")
                    self.assertEqual(leave_msg["id"], guest_id)

    def test_account_multibox_up_to_four_roman_numerals_and_block_fifth(self):
        with TestClient(self.app) as client:
            login_res = client.post(
                "/api/ponytown/auth/login",
                json={"username": "twilight_test", "password": "secret123"},
            )
            self.assertEqual(login_res.status_code, 200)
            token = login_res.json()["game_token"]

            def _hello_account(ws, room="ponyville"):
                ws.send_json({
                    "type": "hello",
                    "mode": "account",
                    "token": token,
                    "room": room,
                    "player": {"charId": "twilight", "name": "紫悦", "x": 100, "y": 200},
                })
                return ws.receive_json()

            def _drain_until(ws, pred, limit=12):
                seen = []
                for _ in range(limit):
                    msg = ws.receive_json()
                    seen.append(msg)
                    if pred(msg):
                        return msg, seen
                self.fail(f"Expected message not received; saw: {seen}")

            with client.websocket_connect("/ws/ponytown") as ws_obs:
                ws_obs.send_json({
                    "type": "hello",
                    "mode": "guest",
                    "guestName": "观察者",
                    "room": "ponyville",
                    "player": {"charId": "pinkie", "name": "碧琪", "x": 120, "y": 200},
                })
                obs_welcome = ws_obs.receive_json()
                self.assertEqual(obs_welcome["type"], "welcome")

                # 1st session: solo -> NO Roman numeral prefix
                with client.websocket_connect("/ws/ponytown") as ws1:
                    w1 = _hello_account(ws1)
                    self.assertEqual(w1["type"], "welcome")
                    self.assertEqual(w1["displayName"], "twilight_test")
                    self.assertEqual(w1["baseDisplayName"], "twilight_test")
                    self.assertEqual(w1["sessionSlot"], 1)
                    self.assertEqual(w1["sessionCount"], 1)
                    sid1 = w1["selfId"]

                    obs_j1 = ws_obs.receive_json()
                    self.assertEqual(obs_j1["type"], "player_join")
                    self.assertEqual(obs_j1["player"]["displayName"], "twilight_test")

                    # 2nd session: now multi-boxing -> I· and II·
                    with client.websocket_connect("/ws/ponytown") as ws2:
                        w2 = _hello_account(ws2)
                        self.assertEqual(w2["type"], "welcome")
                        self.assertEqual(w2["displayName"], "II·twilight_test")
                        self.assertEqual(w2["sessionSlot"], 2)
                        self.assertEqual(w2["sessionCount"], 2)
                        sid2 = w2["selfId"]
                        p1_in_w2 = next(p for p in w2["players"] if p["id"] == sid1)
                        self.assertEqual(p1_in_w2["displayName"], "I·twilight_test")

                        # Session 1 dynamically renamed to I·twilight_test AND receives Session 2 join
                        id1, _ = _drain_until(ws1, lambda m: m.get("type") == "player_identity" and m.get("id") == sid1)
                        self.assertEqual(id1["displayName"], "I·twilight_test")
                        self.assertEqual(id1["sessionSlot"], 1)
                        self.assertEqual(id1["sessionCount"], 2)
                        j2_for_1, _ = _drain_until(ws1, lambda m: m.get("type") == "player_join" and m["player"]["id"] == sid2)
                        self.assertEqual(j2_for_1["player"]["displayName"], "II·twilight_test")

                        # Observer sees Session 1 renamed to I·twilight_test and Session 2 joined as II·twilight_test
                        obs_id1, _ = _drain_until(ws_obs, lambda m: m.get("type") == "player_identity" and m.get("id") == sid1)
                        self.assertEqual(obs_id1["displayName"], "I·twilight_test")
                        obs_j2, _ = _drain_until(ws_obs, lambda m: m.get("type") == "player_join" and m["player"]["id"] == sid2)
                        self.assertEqual(obs_j2["player"]["displayName"], "II·twilight_test")

                        # 3rd session (in an interior room!) -> III·twilight_test
                        with client.websocket_connect("/ws/ponytown") as ws3:
                            w3 = _hello_account(ws3, room="interior:sugarcube")
                            self.assertEqual(w3["displayName"], "III·twilight_test")
                            self.assertEqual(w3["sessionSlot"], 3)
                            self.assertEqual(w3["sessionCount"], 3)

                            # 4th session -> IV·twilight_test
                            with client.websocket_connect("/ws/ponytown") as ws4:
                                w4 = _hello_account(ws4)
                                self.assertEqual(w4["displayName"], "IV·twilight_test")
                                self.assertEqual(w4["sessionSlot"], 4)
                                self.assertEqual(w4["sessionCount"], 4)

                                # 5th attempt via HTTP login -> 409 blocked
                                blocked_login = client.post(
                                    "/api/ponytown/auth/login",
                                    json={"username": "twilight_test", "password": "secret123"},
                                )
                                self.assertEqual(blocked_login.status_code, 409)

                                # 5th attempt via HTTP token-exchange(enter=True) -> 409 blocked
                                blocked_ex = client.post(
                                    "/api/ponytown/auth/token-exchange",
                                    json={"token": token, "enter": True},
                                )
                                self.assertEqual(blocked_ex.status_code, 409)

                                # Read-only probe token-exchange(enter=False) still succeeds & reports 4/4
                                probe_ex = client.post(
                                    "/api/ponytown/auth/token-exchange",
                                    json={"token": token, "enter": False},
                                )
                                self.assertEqual(probe_ex.status_code, 200)
                                self.assertEqual(probe_ex.json()["active_sessions"], 4)
                                self.assertEqual(probe_ex.json()["max_sessions"], 4)

                                # 5th attempt via direct WebSocket -> error(session_limit_reached) + close 4003
                                with client.websocket_connect("/ws/ponytown") as ws5:
                                    err5 = _hello_account(ws5)
                                    self.assertEqual(err5["type"], "error")
                                    self.assertEqual(err5["code"], "session_limit_reached")
                                    with self.assertRaises(Exception) as close_ctx:
                                        ws5.receive_json()
                                    self.assertEqual(getattr(close_ctx.exception, "code", None), 4003)

                                # All 4 existing sessions remain alive
                                self.assertEqual(self.test_hub.account_session_count("twilight_test"), 4)

                    # After ws2, ws3, ws4 all disconnect, ONLY ws1 remains -> Roman numeral prefix removed!
                    revert_self, _ = _drain_until(
                        ws1,
                        lambda m: m.get("type") == "player_identity" and m.get("id") == sid1 and m.get("sessionCount") == 1,
                    )
                    self.assertEqual(revert_self["displayName"], "twilight_test")
                    self.assertEqual(revert_self["sessionSlot"], 1)

                    revert_obs, _ = _drain_until(
                        ws_obs,
                        lambda m: m.get("type") == "player_identity" and m.get("id") == sid1 and m.get("sessionCount") == 1,
                    )
                    self.assertEqual(revert_obs["displayName"], "twilight_test")

                    # Now opening a new 2nd session cleanly assigns II· again
                    with client.websocket_connect("/ws/ponytown") as ws_again:
                        w_again = _hello_account(ws_again)
                        self.assertEqual(w_again["displayName"], "II·twilight_test")
                        self.assertEqual(w_again["sessionSlot"], 2)


if __name__ == "__main__":
    unittest.main()
