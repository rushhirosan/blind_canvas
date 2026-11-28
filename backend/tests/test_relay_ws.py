"""/ws/speech の中継（fake上流、ネットワーク・実APIなし）。"""

import json
import logging
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from jsonschema import Draft202012Validator
from starlette.websockets import WebSocketDisconnect

from app.config import Settings
from app.main import create_app
from app.services.limits import DailyAudioBudget
from tests.fakes import FakeUpstream, a_event, u_event

ORIGIN = "http://localhost:5173"
SECRET = "TEST_KEY_SHOULD_NEVER_LEAK"
CHUNK = b"\x00\x01" * 1600  # 100ms = 3,200 bytes

_schema = json.loads((Path(__file__).parents[2] / "contracts" / "speech.schema.json").read_text())
_server = Draft202012Validator({"$defs": _schema["$defs"], "$ref": "#/$defs/serverMessage"})
_client = Draft202012Validator({"$defs": _schema["$defs"], "$ref": "#/$defs/clientMessage"})


def make_settings(**over) -> Settings:
    base = dict(
        speech_provider="amivoice",
        allowed_origins=(ORIGIN,),
        max_draw_seconds=180,
        max_concurrent_sessions=5,
        daily_audio_seconds_limit=1800,
        amivoice_api_key=SECRET,
        max_games_per_hour=10,
        max_sessions_per_ip=5,
        prepare_idle_seconds=3.0,
        upstream_start_timeout=0.5,
        finalize_timeout=0.5,
    )
    base.update(over)
    return Settings(**base)


class Conn:
    """契約に沿わないサーバメッセージが来たらテストを失敗させるWebSocketラッパー。"""

    def __init__(self, ws):
        self.ws = ws
        self.received: list[dict] = []

    def send(self, obj):
        self.ws.send_text(json.dumps(obj))

    def recv(self) -> dict:
        msg = self.ws.receive_json()
        _server.validate(msg)  # contracts/speech.schema.json の serverMessage に適合
        self.received.append(msg)
        return msg

    def expect_closed(self):
        with pytest.raises(WebSocketDisconnect):
            self.ws.receive_json()


def connect(client, **kw):
    return client.websocket_connect("/ws/speech", headers={"origin": ORIGIN}, **kw)


def ready_and_started(conn: Conn, seconds=60):
    conn.send({"type": "prepare"})
    assert conn.recv() == {"type": "ready"}
    conn.send({"type": "start", "drawSeconds": seconds})
    assert conn.recv() == {"type": "started"}


def make_client(upstream: FakeUpstream | None = None, **kw):
    upstream = upstream or FakeUpstream()
    settings = kw.pop("settings", None) or make_settings()
    app = create_app(settings, connector=upstream.connect, **kw)
    return TestClient(app), upstream


def wait_until(predicate, timeout=2.0):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        if predicate():
            return True
        time.sleep(0.01)
    return predicate()


def test_full_flow_partial_final_stop_ended_and_release():
    up = FakeUpstream(
        events_after_audio=[u_event("中央に赤い"), a_event("中央に赤い丸")],
        events_on_end=[a_event("最後の発話")],
    )
    client, up = make_client(up)
    with client, connect(client) as ws:
        conn = Conn(ws)
        ready_and_started(conn)
        ws.send_bytes(CHUNK)
        assert conn.recv() == {"type": "partial", "text": "中央に赤い"}
        assert conn.recv() == {"type": "final", "segmentId": 1, "text": "中央に赤い丸"}
        conn.send({"type": "stop"})
        # AC-SP-004-01: stop後の残りのfinalを受けてからendedが届く
        assert conn.recv() == {"type": "final", "segmentId": 2, "text": "最後の発話"}
        assert conn.recv() == {"type": "ended"}
        conn.expect_closed()
    assert up.sent_bytes == [b"p" + CHUNK]
    assert up.sent_text[0].startswith("s LSB16K") and up.sent_text[-1] == "e"
    assert wait_until(lambda: up.closed)


def test_ac_sp_002_01_audio_before_started_is_rejected_and_never_sent_upstream():
    # AC-SP-002-01 / AC-SP-002-02(ADR-010): started前（Ready中を含む）の音声は拒否し、上流へ接続も送信もしない。
    client, up = make_client()
    with client, connect(client) as ws:
        conn = Conn(ws)
        conn.send({"type": "prepare"})
        assert conn.recv() == {"type": "ready"}
        ws.send_bytes(CHUNK)  # started 前
        assert conn.recv()["code"] == "AUDIO_BEFORE_START"
        conn.expect_closed()
    assert up.connects == 0 and up.sent_bytes == []


def test_audio_without_prepare_is_rejected():
    client, up = make_client()
    with client, connect(client) as ws:
        ws.send_bytes(CHUNK)
        assert Conn(ws).recv()["code"] == "AUDIO_BEFORE_START"
    assert up.sent_bytes == []


@pytest.mark.parametrize(
    ("reply", "code"),
    [("s can't verify service authorization", "UPSTREAM_AUTH"), ("s can't connect to recognizer server (can't find available servers because all requested servers are busy)", "UPSTREAM_BUSY")],
)
def test_ac_sp_005_01_upstream_start_error_returns_error_not_started_and_releases(reply, code):
    client, up = make_client(FakeUpstream(start_reply=reply))
    with client, connect(client) as ws:
        conn = Conn(ws)
        conn.send({"type": "prepare"})
        conn.recv()
        conn.send({"type": "start", "drawSeconds": 60})
        msg = conn.recv()
        assert msg["type"] == "error" and msg["code"] == code
        assert "authorization" not in msg["message"]  # 生の上流メッセージを出さない
        conn.expect_closed()
    assert all(m["type"] != "started" for m in conn.received)
    assert wait_until(lambda: up.closed)
    assert up.sent_bytes == []


def test_upstream_start_timeout_releases():
    client, up = make_client(FakeUpstream(start_reply=None))
    with client, connect(client) as ws:
        conn = Conn(ws)
        conn.send({"type": "prepare"})
        conn.recv()
        conn.send({"type": "start", "drawSeconds": 60})
        assert conn.recv()["code"] == "UPSTREAM_TIMEOUT"
    assert wait_until(lambda: up.closed)


def test_finalize_timeout_after_stop_returns_error_within_limit_and_releases():
    client, up = make_client(FakeUpstream(reply_to_end=False))
    with client, connect(client) as ws:
        conn = Conn(ws)
        ready_and_started(conn)
        t0 = time.monotonic()
        conn.send({"type": "stop"})
        msg = conn.recv()
        assert msg["code"] == "UPSTREAM_TIMEOUT"
        assert time.monotonic() - t0 < 2.0  # finalize_timeout(0.5秒) で打ち切る
    assert wait_until(lambda: up.closed)


@pytest.mark.parametrize("headers", [{"origin": "https://evil.example"}, {}])
def test_ac_sec_002_01_disallowed_or_missing_origin_is_rejected_without_upstream(headers):
    client, up = make_client()
    with client:
        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect("/ws/speech", headers=headers) as ws:
                ws.send_text(json.dumps({"type": "prepare"}))
                ws.receive_json()
    assert up.connects == 0


@pytest.mark.parametrize(
    "raw",
    [
        "not json", "[]", "{}", '{"type":"nope"}', '{"type":"prepare","extra":1}',
        '{"type":"start"}', '{"type":"start","drawSeconds":29}', '{"type":"start","drawSeconds":31}',
        '{"type":"start","drawSeconds":195}', '{"type":"start","drawSeconds":60.0}',
        '{"type":"start","drawSeconds":"60"}', '{"type":"start","drawSeconds":true}',
        '{"type":"stop","x":1}', "x" * 2000,
    ],
)
def test_invalid_client_messages_are_rejected(raw):
    client, up = make_client()
    with client, connect(client) as ws:
        ws.send_text(raw)
        assert Conn(ws).recv()["code"] == "INVALID_MESSAGE"
    assert up.connects == 0


def test_pydantic_models_agree_with_json_schema_for_client_messages():
    """サーバ側の検証が契約(JSON Schema)と同じ判定になること。"""
    samples = [
        {"type": "prepare"}, {"type": "stop"}, {"type": "start", "drawSeconds": 60},
        {"type": "start", "drawSeconds": 30}, {"type": "start", "drawSeconds": 180},
        {"type": "start", "drawSeconds": 29}, {"type": "start", "drawSeconds": 75},
        {"type": "start", "drawSeconds": 76}, {"type": "start", "drawSeconds": 195},
        {"type": "start"}, {"type": "prepare", "x": 1}, {"type": "unknown"},
    ]
    from app.services.relay import _client_adapter

    for sample in samples:
        schema_ok = _client.is_valid(sample)
        try:
            _client_adapter.validate_python(sample)
            model_ok = True
        except Exception:
            model_ok = False
        assert schema_ok == model_ok, sample


@pytest.mark.parametrize(
    "script",
    [
        [{"type": "start", "drawSeconds": 60}],  # prepareなし
        [{"type": "stop"}],
        [{"type": "prepare"}, {"type": "prepare"}],
        [{"type": "prepare"}, {"type": "stop"}],
    ],
)
def test_out_of_order_messages_return_invalid_state(script):
    client, up = make_client()
    with client, connect(client) as ws:
        conn = Conn(ws)
        for i, msg in enumerate(script):
            conn.send(msg)
            reply = conn.recv()
            if i == len(script) - 1:
                assert reply["code"] == "INVALID_STATE"
    assert up.connects == 0


def test_draw_seconds_above_server_limit_is_rejected():
    client, up = make_client(settings=make_settings(max_draw_seconds=60))
    with client, connect(client) as ws:
        conn = Conn(ws)
        conn.send({"type": "prepare"})
        conn.recv()
        conn.send({"type": "start", "drawSeconds": 75})
        assert conn.recv()["code"] == "INVALID_MESSAGE"
    assert up.connects == 0


@pytest.mark.parametrize("frame", [b"", b"\x00" * 3201, b"\x00" * 32002])
def test_invalid_audio_frames_are_rejected(frame):
    client, up = make_client()
    with client, connect(client) as ws:
        conn = Conn(ws)
        ready_and_started(conn)
        ws.send_bytes(frame)
        assert conn.recv()["code"] == "INVALID_AUDIO"
    assert up.sent_bytes == []


def test_audio_faster_than_realtime_is_rejected():
    t = [0.0]
    client, up = make_client(clock=lambda: t[0])
    with client, connect(client) as ws:
        conn = Conn(ws)
        ready_and_started(conn)
        # 経過0秒で許容されるのは (0+2)*32000*1.25 = 80,000 bytes まで
        for _ in range(25):
            ws.send_bytes(CHUNK)
        ws.send_bytes(CHUNK)
        assert conn.recv()["code"] == "AUDIO_TOO_FAST"
    assert len(up.sent_bytes) == 25


def test_total_audio_over_draw_seconds_is_rejected():
    t = [0.0]
    client, up = make_client(clock=lambda: t[0])
    with client, connect(client) as ws:
        conn = Conn(ws)
        ready_and_started(conn, seconds=30)
        t[0] = 10_000.0  # 速度制限には触れない
        for _ in range(32):
            ws.send_bytes(b"\x00" * 32_000)  # 32秒分 = 30+2秒の許容内
        ws.send_bytes(b"\x00" * 32_000)
        assert conn.recv()["code"] == "AUDIO_LIMIT"
    assert len(up.sent_bytes) == 32


def test_daily_budget_stops_audio_and_blocks_new_games():
    budget = DailyAudioBudget(1.0)  # 1秒 = 32,000 bytes
    t = [0.0]
    client, up = make_client(clock=lambda: t[0], budget=budget)
    with client:
        with connect(client) as ws:
            conn = Conn(ws)
            ready_and_started(conn)
            t[0] = 100.0
            for _ in range(10):
                ws.send_bytes(CHUNK)
            ws.send_bytes(CHUNK)
            assert conn.recv()["code"] == "BUDGET_EXCEEDED"
        with connect(client) as ws2:
            conn2 = Conn(ws2)
            conn2.send({"type": "prepare"})
            conn2.recv()
            connects = up.connects
            conn2.send({"type": "start", "drawSeconds": 60})
            assert conn2.recv()["code"] == "BUDGET_EXCEEDED"
            assert up.connects == connects  # 上限超過後は上流へ接続しない


def test_per_ip_concurrency_and_release_after_disconnect():
    client, up = make_client(settings=make_settings(max_sessions_per_ip=1))
    with client:
        with connect(client) as first:
            Conn(first)
            with connect(client) as second:
                msg = Conn(second).recv()
                assert msg["code"] == "CAPACITY"
        # 1つ目が切れると枠が解放され、再接続できる
        def can_connect() -> bool:
            with connect(client) as ws:
                c = Conn(ws)
                c.send({"type": "prepare"})
                return c.recv() == {"type": "ready"}

        assert wait_until(can_connect)


def test_global_concurrency_limit():
    client, _ = make_client(settings=make_settings(max_concurrent_sessions=1, max_sessions_per_ip=5))
    with client, connect(client) as first:
        Conn(first)
        with connect(client) as second:
            assert Conn(second).recv()["code"] == "CAPACITY"


def test_games_per_hour_rate_limit():
    t = [0.0]
    made: list[FakeUpstream] = []

    async def fresh_connector(settings):
        up = FakeUpstream()  # ゲームごとに新しい上流接続
        made.append(up)
        return await up.connect(settings)

    app = create_app(make_settings(max_games_per_hour=2), connector=fresh_connector, clock=lambda: t[0])
    client = TestClient(app)
    with client:
        for _ in range(2):
            with connect(client) as ws:
                ready_and_started(Conn(ws))
        with connect(client) as ws:
            conn = Conn(ws)
            conn.send({"type": "prepare"})
            conn.recv()
            conn.send({"type": "start", "drawSeconds": 60})
            assert conn.recv()["code"] == "RATE_LIMITED"
    assert len(made) == 2  # 3回目は上流へ接続しない


def test_client_disconnect_mid_session_releases_upstream():
    client, up = make_client()
    with client:
        with connect(client) as ws:
            ready_and_started(Conn(ws))
            ws.send_bytes(CHUNK)
        assert wait_until(lambda: up.closed)


def test_upstream_dropped_mid_session_returns_error():
    client, up = make_client()
    with client, connect(client) as ws:
        conn = Conn(ws)
        ready_and_started(conn)
        up.drop()
        assert conn.recv()["code"] == "UPSTREAM_CLOSED"
    assert wait_until(lambda: up.closed)


def test_fatal_recognition_error_is_reported_without_raw_message():
    client, up = make_client(FakeUpstream(events_after_audio=[a_event("", code="-", message="secret detail")]))
    with client, connect(client) as ws:
        conn = Conn(ws)
        ready_and_started(conn)
        ws.send_bytes(CHUNK)
        msg = conn.recv()
        assert msg["code"] == "UPSTREAM_AUTH" and "secret detail" not in json.dumps(msg)
    assert wait_until(lambda: up.closed)


def test_rejected_or_empty_final_does_not_create_segment():
    up = FakeUpstream(
        events_after_audio=[a_event("", code="o", message="rejected"), a_event("  "), a_event("丸")],
    )
    client, up = make_client(up)
    with client, connect(client) as ws:
        conn = Conn(ws)
        ready_and_started(conn)
        ws.send_bytes(CHUNK)
        assert conn.recv() == {"type": "final", "segmentId": 1, "text": "丸"}


def test_audio_after_stop_is_dropped_not_forwarded():
    client, up = make_client(FakeUpstream(events_on_end=[]))
    with client, connect(client) as ws:
        conn = Conn(ws)
        ready_and_started(conn)
        conn.send({"type": "stop"})
        ws.send_bytes(CHUNK)  # 期限後のPCMは上流へ送らない
        assert conn.recv() == {"type": "ended"}
    assert up.sent_bytes == []


def test_mock_provider_disables_relay():
    client, up = make_client(settings=make_settings(speech_provider="mock", amivoice_api_key=""))
    with client, connect(client) as ws:
        conn = Conn(ws)
        conn.send({"type": "prepare"})
        assert conn.recv()["code"] == "PROVIDER_DISABLED"
    assert up.connects == 0


def test_api_key_audio_and_transcripts_never_appear_in_messages_or_logs(caplog):
    caplog.set_level(logging.DEBUG)
    up = FakeUpstream(events_after_audio=[a_event("ひみつの全文")], events_on_end=[])
    client, up = make_client(up)
    with client, connect(client) as ws:
        conn = Conn(ws)
        ready_and_started(conn)
        ws.send_bytes(b"\x7f\x7f" * 1600)
        conn.recv()
        conn.send({"type": "stop"})
        conn.recv()
    blob = json.dumps(conn.received, ensure_ascii=False) + caplog.text
    assert SECRET not in blob
    assert "ひみつの全文" not in caplog.text
    assert "authorization" not in " ".join(up.sent_text).lower()
