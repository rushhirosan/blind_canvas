"""AmiVoice上流への実際のWebSocket接続（UpstreamTransport の実装）。

認証は HTTP ヘッダ `Authorization: Bearer <APIキー>` で行い、`s` コマンドにはキーを含めない
（公式: websocket-interface-authorization-header）。APIキーは設定オブジェクトからここへ渡るだけで、
ログ・例外メッセージ・クライアントへのレスポンスには出さない。
"""

import logging
from typing import Any

from websockets.asyncio.client import ClientConnection, connect
from websockets.exceptions import ConnectionClosed, InvalidStatus, WebSocketException

from app.config import Settings
from app.services.amivoice import UpstreamClosed, UpstreamError, UpstreamTransport

# websockets はDEBUGでハンドシェイクのヘッダ（Authorization）を記録する。root が DEBUG でも出さない。
logging.getLogger("websockets").setLevel(logging.WARNING)

MAX_UPSTREAM_MESSAGE_BYTES = 1_000_000


class WebSocketUpstreamTransport:
    def __init__(self, ws: ClientConnection) -> None:
        self._ws = ws

    async def send_text(self, text: str) -> None:
        await self._send(text)

    async def send_bytes(self, data: bytes) -> None:
        await self._send(data)

    async def _send(self, payload: str | bytes) -> None:
        try:
            await self._ws.send(payload)
        except ConnectionClosed as exc:
            raise UpstreamClosed() from exc

    async def recv(self) -> str | bytes:
        try:
            return await self._ws.recv()
        except ConnectionClosed as exc:
            raise UpstreamClosed() from exc

    async def close(self) -> None:
        await self._ws.close()


async def connect_amivoice(settings: Settings) -> UpstreamTransport:
    """上流へ接続する。失敗は自アプリのエラーコードの UpstreamError にして返す（生の例外文は出さない）。"""
    try:
        extra: dict[str, Any] = {
            "additional_headers": {"Authorization": f"Bearer {settings.amivoice_api_key}"},
            "open_timeout": settings.upstream_start_timeout,
            "max_size": MAX_UPSTREAM_MESSAGE_BYTES,
            # 音声は小さなフレームで連続送信する。圧縮は使わない。
            "compression": None,
        }
        ws = await connect(settings.amivoice_ws_url, **extra)
    except InvalidStatus as exc:
        # ハンドシェイクでの 401/403 は認証失敗として扱う
        status = exc.response.status_code
        raise UpstreamError("UPSTREAM_AUTH" if status in (401, 403) else "UPSTREAM_UNAVAILABLE") from None
    except (OSError, TimeoutError, WebSocketException):
        raise UpstreamError("UPSTREAM_UNAVAILABLE") from None
    return WebSocketUpstreamTransport(ws)
