"""実際のWebSocket接続（localhost上のfake AmiVoiceサーバ。インターネット・実APIには接続しない）。"""

import asyncio
import json
import logging
import threading
from http import HTTPStatus

import pytest
from fastapi.testclient import TestClient
from websockets.asyncio.server import serve

from app.main import create_app
from app.services.amivoice import AmiVoiceSession, UpstreamEnded, UpstreamError, UpstreamFinal
from app.services.upstream_ws import connect_amivoice
from tests.fakes import a_event, u_event
from tests.test_relay_ws import CHUNK, SECRET, Conn, connect, make_settings, ready_and_started, wait_until


class LocalAmiVoice:
    """AmiVoice WebSocketのwire protocolを話すローカルサーバ（別スレッド）。"""

    def __init__(self, reject_status: HTTPStatus | None = None) -> None:
        self.reject_status = reject_status
        self.headers: dict[str, str] = {}
        self.texts: list[str] = []
        self.audio: list[bytes] = []
        self.port = 0
        self.closed_connections = 0
        self._ready = threading.Event()
        self._loop: asyncio.AbstractEventLoop | None = None
        self._stop: asyncio.Event | None = None

    def __enter__(self) -> "LocalAmiVoice":
        threading.Thread(target=lambda: asyncio.run(self._main()), daemon=True).start()
        assert self._ready.wait(5), "local server did not start"
        return self

    def __exit__(self, *_: object) -> None:
        assert self._loop and self._stop
        self._loop.call_soon_threadsafe(self._stop.set)

    @property
    def url(self) -> str:
        return f"ws://127.0.0.1:{self.port}/v1/nolog/"

    async def _main(self) -> None:
        self._loop = asyncio.get_running_loop()
        self._stop = asyncio.Event()

        def process_request(connection, request):
            self.headers = {k.lower(): v for k, v in request.headers.items()}
            if self.reject_status is not None:
                return connection.respond(self.reject_status, "rejected\n")
            return None

        async with serve(self._handler, "127.0.0.1", 0, process_request=process_request) as server:
            self.port = server.sockets[0].getsockname()[1]
            self._ready.set()
            await self._stop.wait()

    async def _handler(self, ws) -> None:
        try:
            async for message in ws:
                if isinstance(message, str):
                    self.texts.append(message)
                    if message.startswith("s "):
                        await ws.send("s")
                    elif message == "e":
                        await ws.send(a_event("最後の発話"))
                        await ws.send("e")
                else:
                    self.audio.append(message)
                    if len(self.audio) == 1:
                        await ws.send("S 100")
                        await ws.send(u_event("中央に"))
                        await ws.send(a_event("中央に赤い丸"))
        finally:
            self.closed_connections += 1


def test_real_transport_sends_bearer_header_and_speaks_the_protocol():
    with LocalAmiVoice() as server:
        settings = make_settings(amivoice_ws_url=server.url)

        async def go():
            transport = await connect_amivoice(settings)
            session = AmiVoiceSession(transport, settings.amivoice_engine)
            await session.start()
            await session.send_audio(CHUNK)
            await session.finish()
            events = [e async for e in session.events()]
            await session.close()
            return events

        events = asyncio.run(go())
    assert server.headers["authorization"] == f"Bearer {SECRET}"
    assert server.texts[0].startswith("s LSB16K -a-general resultUpdatedInterval=1000")
    assert 'segmenterProperties="postTime=1500"' in server.texts[0]
    assert SECRET not in server.texts[0]  # キーはヘッダのみ、sコマンドには含めない
    assert server.audio == [b"p" + CHUNK]  # バイナリフレーム: 'p' + PCM
    assert server.texts[-1] == "e"
    assert events[-2:] == [UpstreamFinal("最後の発話"), UpstreamEnded()]
    assert UpstreamFinal("中央に赤い丸") in events


@pytest.mark.parametrize(
    ("status", "code"),
    [(HTTPStatus.UNAUTHORIZED, "UPSTREAM_AUTH"), (HTTPStatus.FORBIDDEN, "UPSTREAM_AUTH"), (HTTPStatus.BAD_GATEWAY, "UPSTREAM_UNAVAILABLE")],
)
def test_handshake_rejection_maps_to_error_codes_without_leaking_key(status, code):
    with LocalAmiVoice(reject_status=status) as server:
        settings = make_settings(amivoice_ws_url=server.url)
        with pytest.raises(UpstreamError) as e:
            asyncio.run(connect_amivoice(settings))
    assert e.value.code == code
    assert SECRET not in repr(e.value) and SECRET not in str(e.value)


def test_unreachable_upstream_is_unavailable():
    settings = make_settings(amivoice_ws_url="ws://127.0.0.1:1/v1/nolog/")
    with pytest.raises(UpstreamError) as e:
        asyncio.run(connect_amivoice(settings))
    assert e.value.code == "UPSTREAM_UNAVAILABLE"


def test_end_to_end_browser_to_relay_to_upstream_with_default_connector(caplog):
    caplog.set_level(logging.DEBUG)
    with LocalAmiVoice() as server:
        client = TestClient(create_app(make_settings(amivoice_ws_url=server.url)))  # 既定の実コネクタ
        with client, connect(client) as ws:
            conn = Conn(ws)
            ready_and_started(conn)
            ws.send_bytes(CHUNK)
            assert conn.recv() == {"type": "partial", "text": "中央に"}  # 途中結果
            assert conn.recv() == {"type": "final", "segmentId": 1, "text": "中央に赤い丸"}  # 確定結果
            conn.send({"type": "stop"})
            assert conn.recv() == {"type": "final", "segmentId": 2, "text": "最後の発話"}
            assert conn.recv() == {"type": "ended"}
        assert wait_until(lambda: server.closed_connections == 1)  # 上流接続が解放される
    blob = caplog.text + json.dumps(conn.received, ensure_ascii=False)
    assert SECRET not in blob  # DEBUGログにもAPIキーは出ない
    assert "中央に赤い丸" not in caplog.text  # 全文文字起こしをログに出さない


def test_default_connector_failure_returns_error_to_client():
    client = TestClient(create_app(make_settings(amivoice_ws_url="ws://127.0.0.1:1/v1/nolog/")))
    with client, connect(client) as ws:
        conn = Conn(ws)
        conn.send({"type": "prepare"})
        conn.recv()
        conn.send({"type": "start", "drawSeconds": 60})
        assert conn.recv()["code"] == "UPSTREAM_UNAVAILABLE"


def test_profile_words_from_settings_are_sent_in_s_command_and_session_is_logged(caplog):
    caplog.set_level(logging.INFO)
    with LocalAmiVoice() as server:
        settings = make_settings(amivoice_ws_url=server.url, amivoice_profile_words="中央 ちゅうおう")
        client = TestClient(create_app(settings))
        with client, connect(client) as ws:
            conn = Conn(ws)
            ready_and_started(conn)
            conn.send({"type": "stop"})
            assert conn.recv()["type"] == "final"
            assert conn.recv() == {"type": "ended"}
        assert wait_until(lambda: any("session ended" in r.getMessage() for r in caplog.records))
    assert server.texts[0].endswith('profileWords="中央 ちゅうおう"')
    messages = [r.getMessage() for r in caplog.records if r.name == "blind_canvas.relay"]
    assert any(m.startswith("session started draw_seconds=60") for m in messages)
    assert any("session ended state=ENDED close_code=1000" in m for m in messages)
    assert SECRET not in caplog.text
