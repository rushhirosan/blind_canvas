"""自アプリの /ws/speech 契約（contracts/speech.schema.json）に従う中継セッション。

REQ-SP-002〜005 / REQ-SEC-002: started 前の音声は上流へ送らない、終了待ちは最大5秒、
Origin・状態・フレーム長・送信速度・同時接続・日次上限をサーバで検証し、
終了・切断・例外時には上流接続とタスクを必ず解放する。
音声・全文文字起こし・APIキーはログに出さない。
"""

import asyncio
import contextlib
import json
import logging
import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from typing import Annotated, Literal

from fastapi import WebSocket
from pydantic import BaseModel, ConfigDict, Field, StrictInt, TypeAdapter, ValidationError, field_validator

from app.config import Settings
from app.services.amivoice import (
    AmiVoiceSession,
    UpstreamClosed,
    UpstreamEnded,
    UpstreamError,
    UpstreamFinal,
    UpstreamPartial,
    UpstreamTransport,
)
from app.services.limits import DailyAudioBudget, GameRateLimiter, SessionLimits

logger = logging.getLogger("blind_canvas.relay")

UpstreamConnector = Callable[[Settings], Awaitable[UpstreamTransport]]

# 16kHz mono 16bit = 32,000 bytes/秒
BYTES_PER_SECOND = 32_000
MAX_FRAME_BYTES = BYTES_PER_SECOND  # 1フレーム最大1秒分（通常は100ms=3,200bytes）
MAX_TEXT_BYTES = 1024
# 送信速度: 実時間の1.25倍 + 2秒分のバースト（タブ復帰時などのまとめ送り）まで許容する。
RATE_FACTOR = 1.25
BURST_SECONDS = 2.0
TOTAL_TOLERANCE_SECONDS = 2.0
# 終了待ち以外の接続時間の余裕（接続・停止指示の遅れ）
CONNECTION_GRACE_SECONDS = 15.0

MESSAGES: dict[str, str] = {
    "INVALID_MESSAGE": "不正なメッセージを受信しました",
    "INVALID_STATE": "現在の状態では実行できない操作です",
    "AUDIO_BEFORE_START": "認識の開始前に音声が送られました",
    "INVALID_AUDIO": "音声データの形式または送信量が不正です",
    "AUDIO_TOO_FAST": "音声の送信が速すぎます",
    "AUDIO_LIMIT": "音声の送信量が上限を超えました",
    "PROVIDER_DISABLED": "サーバの音声認識は有効になっていません",
    "CAPACITY": "現在混み合っています。しばらくしてからお試しください",
    "RATE_LIMITED": "短時間にプレイできる回数の上限に達しました。しばらくしてからお試しください",
    "BUDGET_EXCEEDED": "本日の音声認識の上限に達しました。練習モードを使うか、明日お試しください",
    "CONNECTION_TIMEOUT": "接続がタイムアウトしました",
    "UPSTREAM_TIMEOUT": "音声認識の応答がタイムアウトしました",
    "UPSTREAM_AUTH": "音声認識サービスの認証に失敗しました",
    "UPSTREAM_BUSY": "音声認識サービスが混み合っています。しばらくしてからお試しください",
    "UPSTREAM_CLOSED": "音声認識サービスとの接続が切れました",
    "UPSTREAM_UNAVAILABLE": "音声認識サービスに接続できません",
    "UPSTREAM_ERROR": "音声認識サービスでエラーが発生しました",
}
# WebSocket close code（1008: ポリシー違反, 1013: 再試行, 1011: サーバ内部/上流エラー）
CLOSE_CODES = {
    "INVALID_MESSAGE": 1008, "INVALID_STATE": 1008, "AUDIO_BEFORE_START": 1008, "INVALID_AUDIO": 1008,
    "AUDIO_TOO_FAST": 1008, "AUDIO_LIMIT": 1008, "PROVIDER_DISABLED": 1008,
    "CAPACITY": 1013, "RATE_LIMITED": 1013, "BUDGET_EXCEEDED": 1013,
}


# --- クライアント → サーバ メッセージ（contracts/speech.schema.json の clientMessage） ---
class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PrepareMessage(_Strict):
    type: Literal["prepare"]


class StartMessage(_Strict):
    type: Literal["start"]
    drawSeconds: StrictInt = Field(ge=30, le=180)

    @field_validator("drawSeconds")
    @classmethod
    def _multiple_of_15(cls, v: int) -> int:
        if v % 15 != 0:
            raise ValueError("drawSeconds must be a multiple of 15")
        return v


class StopMessage(_Strict):
    type: Literal["stop"]


_client_adapter: TypeAdapter[PrepareMessage | StartMessage | StopMessage] = TypeAdapter(
    Annotated[PrepareMessage | StartMessage | StopMessage, Field(discriminator="type")]
)


class RelayError(Exception):
    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


@dataclass
class RelayContext:
    settings: Settings
    limits: SessionLimits
    rate: GameRateLimiter
    budget: DailyAudioBudget
    connector: UpstreamConnector
    clock: Callable[[], float] = time.monotonic


def build_context(
    settings: Settings,
    connector: UpstreamConnector,
    clock: Callable[[], float] = time.monotonic,
    budget: DailyAudioBudget | None = None,
) -> RelayContext:
    return RelayContext(
        settings=settings,
        limits=SessionLimits(settings.max_concurrent_sessions, settings.max_sessions_per_ip),
        rate=GameRateLimiter(settings.max_games_per_hour, clock),
        budget=budget or DailyAudioBudget(settings.daily_audio_seconds_limit),
        connector=connector,
        clock=clock,
    )


def origin_allowed(origin: str | None, allowed: tuple[str, ...]) -> bool:
    return origin is not None and origin in allowed


async def serve(ws: WebSocket, ctx: RelayContext) -> None:
    """接続を受け付けて1ゲーム分の中継を行う。"""
    # Origin不正は上流へ接続せずハンドシェイクで拒否する（AC-SEC-002-01）。
    if not origin_allowed(ws.headers.get("origin"), ctx.settings.allowed_origins):
        await ws.close(code=1008)
        return
    from app.services.client_ip import client_ip as resolve_client_ip

    ip = resolve_client_ip(ws, trust_proxy=ctx.settings.trust_proxy)
    await ws.accept()
    if not ctx.limits.try_acquire(ip):
        await _send_error(ws, "CAPACITY")
        await _safe_close(ws, 1013)
        return
    try:
        await _Session(ws, ctx, ip).run()
    finally:
        ctx.limits.release(ip)


async def _send_error(ws: WebSocket, code: str) -> None:
    with contextlib.suppress(Exception):
        await ws.send_json({"type": "error", "code": code, "message": MESSAGES.get(code, "エラーが発生しました")})


async def _safe_close(ws: WebSocket, code: int) -> None:
    with contextlib.suppress(Exception):
        await ws.close(code=code)


@dataclass
class _Session:
    ws: WebSocket
    ctx: RelayContext
    ip: str
    state: Literal["INIT", "PREPARED", "STARTING", "STARTED", "STOPPING", "ENDED"] = "INIT"
    segment_id: int = 0
    draw_seconds: int = 0
    audio_bytes: int = 0
    started_at: float = 0.0
    transport: UpstreamTransport | None = None
    upstream: AmiVoiceSession | None = None
    pump: "asyncio.Task[None] | None" = None
    timeout: "asyncio.Timeout | None" = None
    _send_lock: asyncio.Lock = field(default_factory=asyncio.Lock)

    # ---- 実行 ----
    async def run(self) -> None:
        close_code = 1000
        try:
            async with asyncio.timeout(self.ctx.settings.prepare_idle_seconds) as cm:
                self.timeout = cm
                await self._loop()
        except TimeoutError:
            code = "UPSTREAM_TIMEOUT" if self.state in ("STOPPING", "STARTING") else "CONNECTION_TIMEOUT"
            close_code = 1011
            await self._send_error(code)
        except RelayError as e:
            close_code = CLOSE_CODES.get(e.code, 1011)
            await self._send_error(e.code)
        except UpstreamError as e:
            close_code = 1011
            await self._send_error(e.code)
        except UpstreamClosed:
            close_code = 1011
            await self._send_error("UPSTREAM_CLOSED")
        finally:
            # 使用量の監視用。音声・文字起こし・APIキーは記録しない。
            # 解放処理（awaitを含む）がキャンセルされても記録が欠けないよう、先に出す。
            logger.info(
                "session ended state=%s close_code=%d audio_seconds=%.1f finals=%d",
                self.state,
                close_code,
                self.audio_bytes / BYTES_PER_SECOND,
                self.segment_id,
            )
            await self._release()
            await _safe_close(self.ws, close_code)

    async def _release(self) -> None:
        """上流接続・タスクを必ず解放する（正常終了・例外・切断のどれでも）。"""
        if self.pump is not None and not self.pump.done():
            self.pump.cancel()
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await self.pump
        if self.transport is not None:
            with contextlib.suppress(Exception):
                await self.transport.close()
            self.transport = None
        self.upstream = None

    async def _loop(self) -> None:
        recv: asyncio.Task[dict[str, object]] = asyncio.ensure_future(self.ws.receive())
        try:
            while True:
                waiting: set[asyncio.Future[object]] = {recv}  # type: ignore[arg-type]
                if self.pump is not None:
                    waiting.add(self.pump)  # type: ignore[arg-type]
                done, _ = await asyncio.wait(waiting, return_when=asyncio.FIRST_COMPLETED)
                if self.pump is not None and self.pump in done:
                    exc = self.pump.exception()
                    if exc is not None:
                        raise exc
                    await self._send({"type": "ended"})  # 確定結果をすべて送り終えた
                    self.state = "ENDED"
                    return
                message = recv.result()
                if message.get("type") == "websocket.disconnect":
                    return
                data = message.get("bytes")
                text = message.get("text")
                if isinstance(data, bytes):
                    await self._on_audio(data)
                elif isinstance(text, str):
                    await self._on_text(text)
                recv = asyncio.ensure_future(self.ws.receive())
        finally:
            if not recv.done():
                recv.cancel()
                with contextlib.suppress(asyncio.CancelledError, Exception):
                    await recv

    # ---- 送信 ----
    async def _send(self, payload: dict[str, object]) -> None:
        async with self._send_lock:
            await self.ws.send_json(payload)

    async def _send_error(self, code: str) -> None:
        async with self._send_lock:
            await _send_error(self.ws, code)

    # ---- クライアントのJSON ----
    async def _on_text(self, raw: str) -> None:
        if len(raw.encode()) > MAX_TEXT_BYTES:
            raise RelayError("INVALID_MESSAGE")
        try:
            message = _client_adapter.validate_python(json.loads(raw))
        except (ValueError, ValidationError):
            raise RelayError("INVALID_MESSAGE") from None
        if isinstance(message, PrepareMessage):
            await self._on_prepare()
        elif isinstance(message, StartMessage):
            await self._on_start(message.drawSeconds)
        else:
            await self._on_stop()

    async def _on_prepare(self) -> None:
        if self.state != "INIT":
            raise RelayError("INVALID_STATE")
        if self.ctx.settings.speech_provider != "amivoice":
            raise RelayError("PROVIDER_DISABLED")
        self.state = "PREPARED"
        await self._send({"type": "ready"})

    async def _on_start(self, draw_seconds: int) -> None:
        if self.state != "PREPARED":
            raise RelayError("INVALID_STATE")
        if draw_seconds > self.ctx.settings.max_draw_seconds:
            raise RelayError("INVALID_MESSAGE")
        if self.ctx.budget.exhausted():
            raise RelayError("BUDGET_EXCEEDED")
        if not self.ctx.rate.try_start(self.ip):
            raise RelayError("RATE_LIMITED")

        self.state = "STARTING"
        settings = self.ctx.settings
        loop = asyncio.get_running_loop()
        assert self.timeout is not None
        self.timeout.reschedule(loop.time() + settings.upstream_start_timeout + 1.0)
        try:
            self.transport = await asyncio.wait_for(
                self.ctx.connector(settings), settings.upstream_start_timeout
            )
            self.upstream = AmiVoiceSession(
                self.transport,
                settings.amivoice_engine,
                settings.amivoice_profile_words,
                settings.amivoice_segmenter_properties,
            )
            # 上流の正常な開始応答（s）を受けるまで started を返さず、音声も送らない。
            await asyncio.wait_for(self.upstream.start(), settings.upstream_start_timeout)
        except asyncio.TimeoutError:
            raise RelayError("UPSTREAM_TIMEOUT") from None

        self.draw_seconds = draw_seconds
        self.started_at = self.ctx.clock()
        self.state = "STARTED"
        # 描画時間 + 終了待ち + 余裕を接続の最大時間とする。
        self.timeout.reschedule(loop.time() + draw_seconds + settings.finalize_timeout + CONNECTION_GRACE_SECONDS)
        self.pump = asyncio.ensure_future(self._pump(self.upstream))
        logger.info("session started draw_seconds=%d", draw_seconds)
        await self._send({"type": "started"})

    async def _on_stop(self) -> None:
        if self.state != "STARTED" or self.upstream is None or self.timeout is None:
            raise RelayError("INVALID_STATE")
        self.state = "STOPPING"
        # 終了待ちは最大 finalize_timeout 秒（REQ-SP-004）
        self.timeout.reschedule(asyncio.get_running_loop().time() + self.ctx.settings.finalize_timeout)
        await self.upstream.finish()

    # ---- 音声 ----
    async def _on_audio(self, data: bytes) -> None:
        if self.state in ("INIT", "PREPARED", "STARTING"):
            # AC-SP-002-01: startedを返す前の音声は上流へ送らず拒否する。
            raise RelayError("AUDIO_BEFORE_START")
        if self.state != "STARTED":
            return  # 停止指示後に届いた音声は破棄する（上流へは送らない）
        if len(data) == 0 or len(data) % 2 != 0 or len(data) > MAX_FRAME_BYTES:
            raise RelayError("INVALID_AUDIO")
        self.audio_bytes += len(data)
        elapsed = self.ctx.clock() - self.started_at
        if self.audio_bytes > (self.draw_seconds + TOTAL_TOLERANCE_SECONDS) * BYTES_PER_SECOND:
            raise RelayError("AUDIO_LIMIT")
        if self.audio_bytes > (elapsed + BURST_SECONDS) * BYTES_PER_SECOND * RATE_FACTOR:
            raise RelayError("AUDIO_TOO_FAST")
        if not self.ctx.budget.add(len(data) / BYTES_PER_SECOND):
            raise RelayError("BUDGET_EXCEEDED")
        assert self.upstream is not None
        await self.upstream.send_audio(data)  # awaitで上流に追従し、無制限に蓄積しない

    # ---- 上流イベント ----
    async def _pump(self, upstream: AmiVoiceSession) -> None:
        async for event in upstream.events():
            if isinstance(event, UpstreamPartial):
                await self._send({"type": "partial", "text": event.text})
            elif isinstance(event, UpstreamFinal):
                self.segment_id += 1  # 接続ごとの単調増加の正整数
                await self._send({"type": "final", "segmentId": self.segment_id, "text": event.text})
            elif isinstance(event, UpstreamEnded):
                return
