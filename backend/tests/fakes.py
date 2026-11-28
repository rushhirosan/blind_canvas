"""AmiVoice上流のfake（ネットワーク不使用）。公式のwire protocol（s/p/e, U/A）を模す。"""

import asyncio
import json

from app.config import Settings
from app.services.amivoice import UpstreamClosed

_CLOSED = object()


def a_event(text: str, code: str = "", message: str = "") -> str:
    return "A " + json.dumps({"results": [{"text": text}], "text": text, "code": code, "message": message}, ensure_ascii=False)


def u_event(text: str) -> str:
    return "U " + json.dumps({"results": [{"text": text}], "text": text}, ensure_ascii=False)


class FakeUpstream:
    def __init__(
        self,
        *,
        start_reply: str | None = "s",
        events_after_audio: list[str] | None = None,
        events_on_end: list[str] | None = None,
        reply_to_end: bool = True,
    ) -> None:
        self.start_reply = start_reply  # None なら応答しない（開始タイムアウト）
        self.events_after_audio = events_after_audio or []
        self.events_on_end = events_on_end or []
        self.reply_to_end = reply_to_end
        self.connects = 0
        self.sent_text: list[str] = []
        self.sent_bytes: list[bytes] = []
        self.closed = False
        self._queue: asyncio.Queue[object] = asyncio.Queue()
        self._audio_seen = False
        self._loop: asyncio.AbstractEventLoop | None = None

    async def connect(self, _settings: Settings) -> "FakeUpstream":
        self.connects += 1
        self._loop = asyncio.get_running_loop()  # drop() をテストスレッドから安全に呼ぶため
        return self

    # --- UpstreamTransport ---
    async def send_text(self, text: str) -> None:
        self.sent_text.append(text)
        if text.startswith("s ") and self.start_reply is not None:
            self._queue.put_nowait(self.start_reply)
        elif text == "e" and self.reply_to_end:
            for event in self.events_on_end:
                self._queue.put_nowait(event)
            self._queue.put_nowait("e")

    async def send_bytes(self, data: bytes) -> None:
        self.sent_bytes.append(data)
        if not self._audio_seen:
            self._audio_seen = True
            for event in self.events_after_audio:
                self._queue.put_nowait(event)

    async def recv(self) -> str | bytes:
        item = await self._queue.get()
        if item is _CLOSED:
            raise UpstreamClosed()
        assert isinstance(item, (str, bytes))
        return item

    async def close(self) -> None:
        self.closed = True
        self._queue.put_nowait(_CLOSED)

    def drop(self) -> None:
        """上流が突然切断した状況を作る（別スレッドから呼ばれるので thread-safe に投入する）。"""
        assert self._loop is not None
        self._loop.call_soon_threadsafe(self._queue.put_nowait, _CLOSED)
